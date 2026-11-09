// 계산기를 초기화하고 버튼과 키보드 입력을 연결합니다.
function initializeCalculator() {
  const display = document.querySelector("#display");
  const expression = document.querySelector("#expression");
  const keys = document.querySelector(".keys");
  let speechUnavailable = false;
  let displayValue = "0";
  let formattedResult = null;
  let expressionValue = "";
  let firstOperand = null;
  let operator = null;
  let waitingForOperand = false;

  // 한국어 음성으로 버튼 입력을 읽고, 미지원 브라우저에는 오류를 알립니다.
  function speak(text) {
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      if (!speechUnavailable) {
        console.error("이 브라우저에서는 음성 안내를 지원하지 않습니다.");
        speechUnavailable = true;
      }
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = "ko-KR";
    window.speechSynthesis.speak(utterance);
  }

  // 현재 값을 화면에 표시합니다.
  function updateDisplay() {
    display.replaceChildren();
    if (formattedResult?.exponent !== null && formattedResult?.exponent !== undefined) {
      const notation = document.createElement("span");
      notation.className = "scientific-notation";
      const exponent = document.createElement("sup");
      notation.append(document.createTextNode(`${formattedResult.mantissa} × 10`));
      exponent.textContent = formattedResult.exponent;
      notation.append(exponent);
      display.append(notation);
      display.setAttribute(
        "aria-label",
        `${formattedResult.mantissa} 곱하기 10의 ${formattedResult.exponent}제곱`,
      );
    } else {
      display.textContent = formattedResult?.text ?? displayValue;
      display.removeAttribute("aria-label");
    }
    expression.textContent = expressionValue;
  }

  // 계산식에 표시할 숫자를 사람이 읽기 쉬운 형식으로 바꿉니다.
  function formatOperand(value) {
    if (!Number.isFinite(value)) {
      return "오류";
    }
    const formatted = formatResult(value);
    return formatted.exponent === null
      ? formatted.text
      : `${formatted.mantissa} × 10의 ${formatted.exponent}제곱`;
  }

  // 오류 상태를 제외하고 입력한 숫자를 화면 값에 반영합니다.
  function inputDigit(digit) {
    speak(["영", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"][Number(digit)]);
    if (displayValue === "오류" || waitingForOperand) {
      displayValue = digit;
      formattedResult = null;
      waitingForOperand = false;
      if (operator === null) {
        expressionValue = "";
      }
    } else {
      displayValue = displayValue === "0" ? digit : displayValue + digit;
    }
    if (operator !== null) {
      expressionValue = `${formatOperand(firstOperand)} ${operator} ${formatOperand(Number(displayValue))}`;
    }
    updateDisplay();
  }

  // 소수점이 중복되지 않도록 추가합니다.
  function inputDecimal() {
    speak("점");
    if (displayValue === "오류" || waitingForOperand) {
      displayValue = "0.";
      formattedResult = null;
      waitingForOperand = false;
      if (operator === null) {
        expressionValue = "";
      }
    } else if (!displayValue.includes(".")) {
      displayValue += ".";
    }
    if (operator !== null) {
      expressionValue = `${formatOperand(firstOperand)} ${operator} ${formatOperand(Number(displayValue))}`;
    }
    updateDisplay();
  }

  // 선택한 연산자를 저장하고 연속 계산을 처리합니다.
  function chooseOperator(nextOperator) {
    speak({
      "+": "더하기",
      "−": "빼기",
      "×": "곱하기",
      "÷": "나누기",
    }[nextOperator]);
    if (displayValue === "오류") {
      return;
    }
    if (operator && !waitingForOperand) {
      calculate();
      if (displayValue === "오류") {
        return;
      }
    }
    firstOperand = Number(displayValue);
    operator = nextOperator;
    waitingForOperand = true;
    expressionValue = `${formatOperand(firstOperand)} ${operator}`;
    updateDisplay();
  }

  // 저장된 연산을 수행하고 0으로 나누는 경우를 표시합니다.
  function calculate() {
    if (operator === null || firstOperand === null) {
      return;
    }

    const secondOperand = Number(displayValue);
    expressionValue = `${formatOperand(firstOperand)} ${operator} ${formatOperand(secondOperand)} =`;
    let result;
    if (operator === "+") {
      result = firstOperand + secondOperand;
    } else if (operator === "−") {
      result = firstOperand - secondOperand;
    } else if (operator === "×") {
      result = firstOperand * secondOperand;
    } else {
      result = secondOperand === 0 ? NaN : firstOperand / secondOperand;
    }

    displayValue = Number.isFinite(result) ? String(result) : "오류";
    formattedResult = formatResult(result);
    firstOperand = null;
    operator = null;
    waitingForOperand = true;
    updateDisplay();
  }

  // 큰 수는 지수로 표시하고 소수는 앞자리부터 화면 길이에 맞춥니다.
  function formatResult(value) {
    if (!Number.isFinite(value)) {
      return { text: "오류", mantissa: null, exponent: null };
    }

    if (Math.abs(value) >= 1e12 || (value !== 0 && Math.abs(value) < 1e-6)) {
      const [mantissa, exponent] = value.toExponential(8).split("e");
      return {
        text: null,
        mantissa: mantissa.replace(/\.?0+$/, ""),
        exponent: Number(exponent),
      };
    }

    const roundedValue = Number(value.toPrecision(15));
    const resultText = String(roundedValue);
    const [integer, fraction] = resultText.split(".");
    if (fraction === undefined || resultText.includes("e")) {
      return { text: resultText, mantissa: null, exponent: null };
    }

    const visibleFractionLength = Math.max(0, 15 - integer.length);
    return {
      text: fraction.length > visibleFractionLength
        ? `${integer}.${fraction.slice(0, visibleFractionLength)}`
        : resultText,
      mantissa: null,
      exponent: null,
    };
  }

  // 계산기 상태를 처음 값으로 되돌립니다.
  function clearCalculator() {
    speak("초기화");
    displayValue = "0";
    formattedResult = null;
    expressionValue = "";
    firstOperand = null;
    operator = null;
    waitingForOperand = false;
    updateDisplay();
  }

  // 현재 숫자의 마지막 자리를 지웁니다.
  function deleteLastDigit() {
    speak("지우기");
    displayValue = displayValue.length > 1 ? displayValue.slice(0, -1) : "0";
    formattedResult = null;
    if (operator !== null) {
      expressionValue = `${formatOperand(firstOperand)} ${operator} ${formatOperand(Number(displayValue))}`;
    }
    updateDisplay();
  }

  // 화면 버튼의 입력 종류에 맞는 동작을 실행합니다.
  function handleButtonClick(event) {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }
    if (button.dataset.digit !== undefined) {
      inputDigit(button.dataset.digit);
    } else if (button.dataset.operator) {
      chooseOperator(button.dataset.operator);
    } else if (button.dataset.action === "decimal") {
      inputDecimal();
    } else if (button.dataset.action === "equals") {
      speak("계산");
      calculate();
    } else if (button.dataset.action === "clear") {
      clearCalculator();
    } else if (button.dataset.action === "backspace") {
      deleteLastDigit();
    }
  }

  // 키보드 입력을 계산기 버튼 동작에 연결합니다.
  function handleKeydown(event) {
    if (/^\d$/.test(event.key)) {
      inputDigit(event.key);
    } else if (event.key === ".") {
      inputDecimal();
    } else if (event.key === "+" || event.key === "-") {
      chooseOperator(event.key === "-" ? "−" : event.key);
    } else if (event.key === "*" || event.key === "/") {
      chooseOperator(event.key === "*" ? "×" : "÷");
    } else if (event.key === "Enter" || event.key === "=") {
      event.preventDefault();
      speak("계산");
      calculate();
    } else if (event.key === "Escape") {
      clearCalculator();
    } else if (event.key === "Backspace") {
      deleteLastDigit();
    }
  }

  keys.addEventListener("click", handleButtonClick);
  document.addEventListener("keydown", handleKeydown);
}

initializeCalculator();
