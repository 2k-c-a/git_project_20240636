// 경기도_BMS정류소정보.csv (CP949) → data/stations.json (UTF-8, 필요한 항목만)
// 실행: node js/build-stations.js
//
// CSV 의 X/Y좌표는 옛 한국 측지계(Bessel 타원체, 중부원점 TM) 좌표라서
// 지도에 쓰려면 위도/경도(WGS84)로 변환해야 합니다.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, '경기도_BMS정류소정보.csv');
const OUT = path.join(ROOT, 'data', 'stations.json');

/* ---------- CSV 읽기 ---------- */
function parseCsvLine(line) {
  const out = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      out.push(cell); cell = '';
    } else cell += ch;
  }
  out.push(cell);
  return out;
}

/* ---------- 좌표 변환 ---------- */
const RAD = Math.PI / 180;
const BESSEL = { a: 6377397.155, f: 1 / 299.1528128 };
const WGS84 = { a: 6378137, f: 1 / 298.257223563 };
// 중부원점 (위도 38, 경도 127도 + 10.405초 보정) / 가산값 X 500000, Y 200000  (EPSG:5174)
const TM = { lat0: 38, lon0: 127 + 10.405 / 3600, k0: 1, FE: 200000, FN: 500000 };
// Bessel(Tokyo) → WGS84 이동량 (m)
const SHIFT = [-146.43, 507.89, 681.46];

// TM 좌표 → 위도/경도 (Snyder 공식)
function tmToGeo(E, N, { a, f }, { lat0, lon0, k0, FE, FN }) {
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);
  const A0 = 1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256;
  const meridian = (p) =>
    a * (A0 * p
      - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
      + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p)
      - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));

  const mu = (meridian(lat0 * RAD) + (N - FN) / k0) / (a * A0);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p1 = mu
    + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu)
    + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu)
    + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);

  const sin = Math.sin(p1), cos = Math.cos(p1), tan = Math.tan(p1);
  const C1 = ep2 * cos ** 2;
  const T1 = tan ** 2;
  const N1 = a / Math.sqrt(1 - e2 * sin ** 2);
  const R1 = (a * (1 - e2)) / (1 - e2 * sin ** 2) ** 1.5;
  const D = (E - FE) / (N1 * k0);

  const lat = p1 - ((N1 * tan) / R1) * (
    D ** 2 / 2
    - ((5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4) / 24
    + ((61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6) / 720);
  const lon = lon0 * RAD + (D
    - ((1 + 2 * T1 + C1) * D ** 3) / 6
    + ((5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5) / 120) / cos;
  return [lat / RAD, lon / RAD];
}

function geoToXyz(lat, lon, { a, f }) {
  const e2 = 2 * f - f * f;
  const s = Math.sin(lat * RAD);
  const N = a / Math.sqrt(1 - e2 * s * s);
  return [
    N * Math.cos(lat * RAD) * Math.cos(lon * RAD),
    N * Math.cos(lat * RAD) * Math.sin(lon * RAD),
    N * (1 - e2) * s,
  ];
}

function xyzToGeo(x, y, z, { a, f }) {
  const e2 = 2 * f - f * f;
  const p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 6; i++) {
    const s = Math.sin(lat);
    lat = Math.atan2(z + e2 * (a / Math.sqrt(1 - e2 * s * s)) * s, p);
  }
  return [lat / RAD, Math.atan2(y, x) / RAD];
}

// CSV 의 Y좌표 = 동쪽(E), X좌표 = 북쪽(N)
function toWgs84(east, north) {
  const [lat, lon] = tmToGeo(east, north, BESSEL, TM);
  const [x, y, z] = geoToXyz(lat, lon, BESSEL);
  return xyzToGeo(x + SHIFT[0], y + SHIFT[1], z + SHIFT[2], WGS84);
}

// GPS 좌표는 "도분" 형식 (3728.8188 = 37도 28.8188분), 열이 뒤바뀐 행도 있음
function gpsDegMin(v) {
  const n = Number(v);
  const deg = Math.floor(n / 100);
  return deg + (n - deg * 100) / 60;
}

/* ---------- 변환 실행 ---------- */
const text = new TextDecoder('euc-kr').decode(fs.readFileSync(SRC));
const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean);
const header = parseCsvLine(headerLine);
const col = (name) => {
  const i = header.indexOf(name);
  if (i < 0) throw new Error(`CSV 에 "${name}" 열이 없습니다.`);
  return i;
};
const C = {
  id: col('정류장아이디'), name: col('정류장명'),
  east: col('Y좌표'), north: col('X좌표'),
  gpsX: col('GPSX좌표'), gpsY: col('GPSY좌표'),
  ars: col('ARS아이디'), type: col('정류장유형명'), use: col('사용구분'),
};

const stations = [];
const errors = [];
let skipped = 0;

for (const line of lines) {
  const c = parseCsvLine(line);
  const id = c[C.id]?.trim();
  const name = c[C.name]?.trim();
  const east = Number(c[C.east]);
  const north = Number(c[C.north]);
  if (!id || !name || !east || !north || c[C.use] === 'N') { skipped++; continue; }

  const [lat, lng] = toWgs84(east, north);

  // 정확도 확인용: GPS 값이 있는 정류소와 비교
  if (c[C.gpsX] && c[C.gpsY]) {
    const g = [gpsDegMin(c[C.gpsX]), gpsDegMin(c[C.gpsY])].sort((a, b) => a - b);
    errors.push(Math.hypot((lat - g[0]) * 111000, (lng - g[1]) * 88000));
  }

  stations.push([
    id,
    name,
    (c[C.ars] || '').trim(),
    Math.round(lat * 1e6) / 1e6,
    Math.round(lng * 1e6) / 1e6,
    (c[C.type] || '').trim(),
  ]);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({
  fields: ['id', 'name', 'ars', 'lat', 'lng', 'type'],
  stations,
}));

errors.sort((a, b) => a - b);
const pct = (p) => errors[Math.floor(errors.length * p)]?.toFixed(1);
console.log(`정류소 ${stations.length}개 저장 (제외 ${skipped}개) → ${path.relative(ROOT, OUT)}`);
console.log(`GPS 비교 ${errors.length}개: 중앙값 ${pct(0.5)}m, 90% ${pct(0.9)}m, 99% ${pct(0.99)}m`);
