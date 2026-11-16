package com.example.a11th

import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : AppCompatActivity() {

    lateinit var button: Button
    lateinit var imageView: ImageView
    lateinit var imageView2: ImageView

    lateinit var snail: ImageView
    lateinit var shell1: ImageButton
    lateinit var shell2: ImageButton
    lateinit var shell3: ImageButton
    lateinit var shell4: ImageButton


    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_main)
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }

        button = findViewById(R.id.button)
        imageView = findViewById(R.id.cat1)
        imageView2 = findViewById(R.id.cat2)

        snail = findViewById(R.id.snail)
        shell1 = findViewById(R.id.shell1)
        shell2 = findViewById(R.id.shell2)
        shell3 = findViewById(R.id.shell3)
        shell4 = findViewById(R.id.shell4)

        shell1.setOnClickListener(object : View.OnClickListener {
            override fun onClick(v: View?) {
                snail.setImageResource(R.drawable.snail_shell1)
                Toast.makeText(applicationContext, "틀렸습니다", Toast.LENGTH_SHORT).show()
            }
        })

        shell2.setOnClickListener(object : View.OnClickListener {
            override fun onClick(v: View?) {
                snail.setImageResource(R.drawable.snail_shell2)
                Toast.makeText(applicationContext, "정답입니다", Toast.LENGTH_SHORT).show()
            }
        })

        shell3.setOnClickListener(object : View.OnClickListener {
            override fun onClick(v: View?) {
                snail.setImageResource(R.drawable.snail_shell3)
                Toast.makeText(applicationContext, "틀렸습니다", Toast.LENGTH_SHORT).show()
            }
        })

        shell4.setOnClickListener(object : View.OnClickListener {
            override fun onClick(v: View?) {
                snail.setImageResource(R.drawable.snail_shell4)
                Toast.makeText(applicationContext, "틀렸습니다", Toast.LENGTH_SHORT).show()
            }
        })
    }

    fun onButtonClick(view: View) {
        button.text = "asdf"
        button.backgroundTintList =
            android.content.res.ColorStateList.valueOf(
                android.graphics.Color.parseColor("#121212")
            )
        imageView.visibility = View.VISIBLE
        imageView2.visibility = View.VISIBLE

    }
}