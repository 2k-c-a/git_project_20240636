package com.example.a10th_02

import android.os.Bundle
import android.graphics.Color
import android.content.res.ColorStateList
import android.widget.ImageView
import android.widget.Button
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContentView(R.layout.activity_main)

        // 화면 위젯 연결
        val imageView = findViewById<ImageView>(R.id.imageView)
        val btnChange = findViewById<Button>(R.id.btnChange)

        // 사진 3개 준비
        val images = intArrayOf(
            R.drawable.photo1,
            R.drawable.photo2,
            R.drawable.photo3,
            R.drawable.photo4,
            R.drawable.photo5
        )

        // 버튼 색상 3개 준비
        val colors = intArrayOf(
            Color.RED,
            Color.BLUE,
            Color.GREEN,
            Color.YELLOW,
            Color.MAGENTA
        )

        // 현재 사진 번호
        var index = 0

        // 버튼 클릭 이벤트
        btnChange.setOnClickListener {

            // 다음 사진으로 이동
            index = (index + 1) % images.size

            // 사진 변경
            imageView.setImageResource(images[index])

            // 버튼 색상 변경
            btnChange.backgroundTintList =
                ColorStateList.valueOf(colors[index])
        }
    }
}