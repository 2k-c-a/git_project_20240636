package com.example.menu_test

import android.os.Bundle
import android.view.Menu
import android.view.MenuInflater
import android.view.MenuItem
import android.view.View
import android.widget.Button
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity(), View.OnClickListener {

    lateinit var ivObjA: ImageView
    lateinit var ivObjB: ImageView
    lateinit var ivObjOp: ImageView
    lateinit var ivObjResult: ImageView
    lateinit var ivObjResult0: ImageView

    var number = intArrayOf(
        R.drawable.num0, R.drawable.num1, R.drawable.num2, R.drawable.num3,
        R.drawable.num4, R.drawable.num5, R.drawable.num6, R.drawable.num7,
        R.drawable.num8, R.drawable.num9
    )
    var btnNumber = intArrayOf(
        R.drawable.btn0, R.drawable.btn1, R.drawable.btn2, R.drawable.btn3,
        R.drawable.btn4, R.drawable.btn5, R.drawable.btn6, R.drawable.btn7,
        R.drawable.btn8, R.drawable.btn9
    )

    var buttonChoice = intArrayOf(R.id.buttonChoice1, R.id.buttonChoice2, R.id.buttonChoice3)
    var btnObjChoice: Array<ImageButton?> = arrayOfNulls<ImageButton>(3)

    var operator = "+"
    var question = 0
    var select: Int = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        //enableEdgeToEdge()  // 앱 바가 상태 바와 겹치지 않도록 주석 처리
        setContentView(R.layout.activity_main)
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }
        Calulate("+")      // 처음 문제 출제 (기본 연산자 '+')

        // 리셋 버튼: 연산자와 숫자를 모두 무작위로 바꿔 새 문제 출제
        findViewById<Button>(R.id.buttonReset).setOnClickListener {
            Calulate(arrayOf("+", "-", "*", "%").random())
        }
    }

    fun Calulate(operator: String) {
        var partA = (Math.random() * 9).roundToInt()
        var partB = (Math.random() * 9).roundToInt()
        this.operator = operator

        // 곱하기에서 앞 숫자가 0이면 어떤 수를 넣어도 답이 0이라 정답이 하나로 정해지지 않음
        if (operator == "*" && partA == 0) partA = (1..9).random()

        ivObjOp = findViewById(R.id.imageViewOp)
        var result = 0

        // 연산자별 계산
        when (operator) {
            "+" -> {
                result = partA + partB
                ivObjOp.setImageResource(R.drawable.op1)
            }
            "-" -> {
                result = partA - partB
                ivObjOp.setImageResource(R.drawable.op2)
            }
            "*" -> {
                result = partA * partB
                ivObjOp.setImageResource(R.drawable.op3)
            }
            "%" -> {
                if (partA == 0) partA = 1
                if (partB == 0) partB = 1
                if (partA < partB) {      // 큰 수를 앞으로 (교재의 swap 오류 수정)
                    val swap = partA
                    partA = partB
                    partB = swap
                }
                result = partA % partB
                ivObjOp.setImageResource(R.drawable.op4)
            }
        }

        question = partB

        // 오답 만들기: 넣어도 같은 결과가 나오는 숫자는 오답에서 제외해서 정답이 하나만 되도록 함
        // (예: 7 % ? = 1 이면 2, 3, 6 모두 맞으므로 정답 외의 2, 3, 6은 보기로 쓰지 않음)
        val wrongs = (0..9).filter { it != partB && compute(operator, partA, it) != result }
            .shuffled()
        val wrongAnswer1 = wrongs[0]
        val wrongAnswer2 = wrongs[1]

        ivObjA = findViewById(R.id.imageViewA)
        ivObjB = findViewById(R.id.imageViewB)
        ivObjResult0 = findViewById(R.id.imageViewResult0)
        ivObjResult = findViewById(R.id.imageViewResult)

        // 문제 표시
        ivObjA.setImageResource(number[partA])
        ivObjB.setImageResource(R.drawable.op6)   // 물음표
        ivObjResult0.visibility = View.VISIBLE

        // 결과 십의 자리 (음수면 '-' 표시)
        if (result < 0) ivObjResult0.setImageResource(R.drawable.op2)
        else if (result < 10) ivObjResult0.visibility = View.GONE
        else ivObjResult0.setImageResource(number[result / 10])

        // 결과 일의 자리
        if (result < 0) ivObjResult.setImageResource(number[(result * -1) % 10])
        else ivObjResult.setImageResource(number[result % 10])

        // 정답 버튼 위치를 무작위로 정하기
        val index = (Math.random() * 3).toInt()
        var index2 = index + 1
        if (index2 == 3) index2 = 0
        var index3 = index2 + 1
        if (index3 == 3) index3 = 0
        select = index

        // 보기 버튼 객체 연결
        btnObjChoice[index] = findViewById(buttonChoice[index])
        btnObjChoice[index2] = findViewById(buttonChoice[index2])
        btnObjChoice[index3] = findViewById(buttonChoice[index3])

        // 클릭 리스너 등록
        btnObjChoice[index]?.setOnClickListener(this)
        btnObjChoice[index2]?.setOnClickListener(this)
        btnObjChoice[index3]?.setOnClickListener(this)

        // 보기 이미지 설정
        btnObjChoice[index]?.setBackgroundResource(btnNumber[partB])
        btnObjChoice[index2]?.setBackgroundResource(btnNumber[wrongAnswer1])
        btnObjChoice[index3]?.setBackgroundResource(btnNumber[wrongAnswer2])
    }

    // 연산 결과 (나머지에서 0으로 나누는 경우는 결과 없음 = null)
    fun compute(operator: String, a: Int, b: Int): Int? = when (operator) {
        "+" -> a + b
        "-" -> a - b
        "*" -> a * b
        "%" -> if (b == 0) null else a % b
        else -> null
    }

    // 보기 버튼 클릭 처리
    override fun onClick(view: View) {
        when (view.id) {
            R.id.buttonChoice1 ->
                if (buttonChoice[select] == R.id.buttonChoice1)
                    Toast.makeText(applicationContext, "정답입니다!", Toast.LENGTH_SHORT).show()
                else Toast.makeText(applicationContext, "틀렸습니다!", Toast.LENGTH_SHORT).show()

            R.id.buttonChoice2 ->
                if (buttonChoice[select] == R.id.buttonChoice2)
                    Toast.makeText(applicationContext, "정답입니다!", Toast.LENGTH_SHORT).show()
                else Toast.makeText(applicationContext, "틀렸습니다!", Toast.LENGTH_SHORT).show()

            R.id.buttonChoice3 ->
                if (buttonChoice[select] == R.id.buttonChoice3)
                    Toast.makeText(applicationContext, "정답입니다!", Toast.LENGTH_SHORT).show()
                else Toast.makeText(applicationContext, "틀렸습니다!", Toast.LENGTH_SHORT).show()
        }
    }

    // 옵션 메뉴 생성
    override fun onCreateOptionsMenu(menu: Menu?): Boolean {
        val inflater: MenuInflater = menuInflater
        inflater.inflate(R.menu.menu, menu)
        return super.onCreateOptionsMenu(menu)
    }

    // 메뉴 항목 선택 처리
    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        when (item.itemId) {
            R.id.item01 -> {
                Calulate("+")
                return true
            }
            R.id.item02 -> {
                Calulate("-")
                return true
            }
            R.id.item03 -> {
                Calulate("*")
                return true
            }
            R.id.item04 -> {
                Calulate("%")
                return true
            }
        }
        return super.onOptionsItemSelected(item)
    }
}
