// 간단한 로컬 서버
// - 정적 파일(index.html, css, js)을 제공
// - /api/arrivals, /api/direction 요청을 받아 .env 의 API 키를 붙여 공공데이터포털에 대신 요청 (키는 브라우저로 가지 않음)
//   /api/direction: 정류소의 진행 방향(다음 정류장) — 경기도_버스노선조회 API, .env 의 BUS_DIRECTION_KEY 사용
// 실행: node js/server.js  →  http://localhost:8613

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8613;
const ROOT = path.join(__dirname, '..'); // 12th 폴더 (index.html, .env 위치)
const API_ROOT = 'https://apis.data.go.kr/6410000';

// .env 읽기 (외부 패키지 없이)
function loadEnv() {
  const env = {};
  try {
    const text = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // .env 가 없으면 빈 값
  }
  return env;
}

// 공공데이터포털 키는 Encoding/Decoding 두 가지가 있음 → 어느 쪽을 넣어도 동작하도록
function encodeKey(key) {
  return key.includes('%') ? key : encodeURIComponent(key);
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

class ApiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

// 공공데이터포털 호출 → msgBody 의 목록(listName)을 배열로 돌려줌
// keyName: .env 에서 읽을 키 이름 (API 마다 따로 발급받은 키를 쓸 수 있음)
async function callApi(service, operation, params, listName, keyName = 'BUS_API_KEY') {
  const env = loadEnv(); // 매 요청마다 읽어서 .env 수정 후 재시작 없이 반영
  const key = env[keyName] || env.BUS_API_KEY;
  if (!key) throw new ApiError(`.env 파일에 ${keyName} 가 비어 있습니다.`, 500);

  const query = Object.entries(params).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const apiUrl = `${API_ROOT}/${service}/v2/${operation}?serviceKey=${encodeKey(key)}${query}&format=json`;

  let text;
  try {
    text = await (await fetch(apiUrl)).text();
  } catch (e) {
    throw new ApiError(`API 서버에 연결하지 못했습니다. (${e.message})`);
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // 키 오류 등은 XML/텍스트로 오는 경우가 있음
    const msg = (text.match(/<returnAuthMsg>([^<]+)/) || text.match(/<resultMsg>([^<]+)/) || [])[1];
    throw new ApiError(`API 응답 오류: ${msg || text.slice(0, 100)}`);
  }

  // 인증 오류 (예: 활용신청하지 않은 API → "등록되지 않은 서비스키")
  const auth = data?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (auth) throw new ApiError(`API 인증 오류: ${auth.returnAuthMsg || auth.errMsg}`, 403);

  const header = data?.response?.msgHeader || {};
  const code = Number(header.resultCode);
  if (code === 4) return []; // 결과 없음
  if (code !== 0) throw new ApiError(header.resultMessage || 'API 오류가 발생했습니다.');

  const list = data?.response?.msgBody?.[listName] || [];
  return Array.isArray(list) ? list : [list]; // 1건이면 객체로 오는 경우 대비
}

const getArrivals = (stationId) =>
  callApi('busarrivalservice', 'getBusArrivalListv2', { stationId }, 'busArrivalList');

// 노선의 정류소 순서는 거의 바뀌지 않으므로 하루 동안 기억 (API 호출 절약)
const DAY = 24 * 60 * 60 * 1000;
const routeCache = new Map();   // routeId → { time, list }
const directionCache = new Map(); // stationId → { time, data }

async function getRouteStations(routeId) {
  const hit = routeCache.get(routeId);
  if (hit && Date.now() - hit.time < DAY) return hit.list;
  const list = await callApi('busrouteservice', 'getBusRouteStationListv2', { routeId }, 'busRouteStationList', 'BUS_DIRECTION_KEY');
  routeCache.set(routeId, { time: Date.now(), list });
  return list;
}

// 정류소의 진행 방향 = 그 정류소에 서는 버스들의 "다음 정류장"
async function getDirection(stationId) {
  const hit = directionCache.get(stationId);
  if (hit && Date.now() - hit.time < DAY) return hit.data;

  const arrivals = await getArrivals(stationId);
  // 노선 여러 개를 확인해 가장 많이 나온 다음 정류장을 고름 (최대 3개 노선만 → 호출 절약)
  const routes = [];
  for (const a of arrivals) {
    if (has(a.routeId) && has(a.staOrder) && !routes.some((r) => r.routeId === String(a.routeId))) {
      routes.push({ routeId: String(a.routeId), staOrder: Number(a.staOrder) });
    }
    if (routes.length === 3) break;
  }

  const counts = new Map();
  for (const r of routes) {
    const list = await getRouteStations(r.routeId);
    const i = list.findIndex((s) => Number(s.stationSeq) === r.staOrder && String(s.stationId) === stationId);
    const next = i >= 0 ? list[i + 1] : null;
    if (next?.stationName) counts.set(next.stationName, (counts.get(next.stationName) || 0) + 1);
  }

  const next = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  // 운행 중인 버스가 없으면 방향을 알 수 없음 → 잠깐만 기억했다가 다시 시도
  const data = { next };
  directionCache.set(stationId, { time: next ? Date.now() : Date.now() - DAY + 10 * 60 * 1000, data });
  return data;
}

const has = (v) => v !== undefined && v !== null && v !== '';

async function handleArrivals(req, res, url) {
  const stationId = url.searchParams.get('stationId') || '';
  if (!/^\d+$/.test(stationId)) return sendJson(res, 400, { error: '정류소 ID는 숫자로 입력해 주세요.' });
  try {
    sendJson(res, 200, { list: await getArrivals(stationId) });
  } catch (e) {
    sendJson(res, e.status || 502, { error: e.message });
  }
}

async function handleDirection(req, res, url) {
  const stationId = url.searchParams.get('stationId') || '';
  if (!/^\d+$/.test(stationId)) return sendJson(res, 400, { error: '정류소 ID는 숫자로 입력해 주세요.' });
  try {
    sendJson(res, 200, await getDirection(stationId));
  } catch (e) {
    sendJson(res, e.status || 502, { error: e.message });
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveStatic(res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.normalize(path.join(ROOT, pathname));
  const rel = path.relative(ROOT, filePath);
  // 폴더 밖, 숨김 파일(.env 등), 서버 코드는 제공하지 않음
  if (rel.startsWith('..') || rel.split(path.sep).some((p) => p.startsWith('.')) || rel === path.join('js', 'server.js')) {
    res.writeHead(404);
    return res.end('Not found');
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(filePath)] || 'application/octet-stream' });
    res.end(buf);
  });
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/api/arrivals') return handleArrivals(req, res, url);
    if (url.pathname === '/api/direction') return handleDirection(req, res, url);
    serveStatic(res, decodeURIComponent(url.pathname));
  })
  .listen(PORT, () => console.log(`버스 도착 정보: http://localhost:${PORT}`));
