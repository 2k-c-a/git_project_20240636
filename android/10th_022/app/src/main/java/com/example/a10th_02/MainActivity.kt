package com.example.a10th_02

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_main)
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }

        val txtResult =findViewById<TextView>(R.id.txtResult)
        val btn0 = findViewById<Button>(R.id.btn0)
        val btn1 = findViewById<Button>(R.id.btn1)
        val btn2 = findViewById<Button>(R.id.btn2)
        val btn3 = findViewById<Button>(R.id.btn3)
        val btn4 = findViewById<Button>(R.id.btn4)
        val btn5 = findViewById<Button>(R.id.btn5)
        val btn6 = findViewById<Button>(R.id.btn6)
        val btn7 = findViewById<Button>(R.id.btn7)
        val btn8 = findViewById<Button>(R.id.btn8)
        val btn9 = findViewById<Button>(R.id.btn9)
        val btnC = findViewById<Button>(R.id.btnC)
        val btnPlus = findViewById<Button>(R.id.btnPlus)
        val btnDiv = findViewById<Button>(R.id.btnDiv)
        val btnMinus = findViewById<Button>(R.id.btnMinus)
        val btnMul = findViewById<Button>(R.id.btnMul)

        btn0.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "0"
        }

        btn1.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "1"
        }

        btn2.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "2"
        }

        btn3.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "3"
        }

        btn4.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "4"
        }

        btn5.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "5"
        }

        btn6.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "6"
        }

        btn7.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "7"
        }

        btn8.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "8"
        }

        btn9.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "9"
        }

        btnPlus.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "+"
        }

        btnMul.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "*"
        }

        btnMinus.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "-"
        }

        btnDiv.setOnClickListener {
            txtResult.text = txtResult.text.toString() + "/"
        }

        btnC.setOnClickListener {
            txtResult.text = ""
        }

    }
}