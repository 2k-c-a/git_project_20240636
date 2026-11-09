
package com.example.a10th

import android.os.Bundle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import android.widget.EditText
import android.widget.Button
import android.widget.TextView

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_main)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(
                systemBars.left,
                systemBars.top,
                systemBars.right,
                systemBars.bottom
            )
            insets
        }

        // 1. XML에 있는 위젯 연결하기
        val name = findViewById<EditText>(R.id.editTextText)
        val password = findViewById<EditText>(R.id.editTextTextPassword)
        val email = findViewById<EditText>(R.id.editTextTextEmailAddress)
        val birthdate = findViewById<EditText>(R.id.editTextDate)
        val phone = findViewById<EditText>(R.id.editTextPhone)

        val button = findViewById<Button>(R.id.button)
        val result = findViewById<TextView>(R.id.textView)


        button.setOnClickListener {


            val nameValue = name.text.toString()
            val passwordValue = password.text.toString()
            val emailValue = email.text.toString()
            val birthdateValue = birthdate.text.toString()
            val phoneValue = phone.text.toString()

            result.text = """
                이름 : $nameValue
                비밀번호 : $passwordValue
                이메일 : $emailValue
                생년월일 : $birthdateValue
                전화번호 : $phoneValue
            """.trimIndent()
        }
    }
}
