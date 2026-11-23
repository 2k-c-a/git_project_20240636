package com.example.a12th

import android.os.Bundle
import android.widget.ImageView
import android.widget.ToggleButton
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    lateinit var bgImage: ImageView
    lateinit var switchImage: ImageView
    lateinit var toggleButton: ToggleButton
    lateinit var lights: List<ImageView>

    // 꺼진 조명(1로 시작) / 켜진 조명(2로 시작)
    private val lightsOff = listOf(R.drawable.light11, R.drawable.light12, R.drawable.light13)
    private val lightsOn = listOf(R.drawable.light21, R.drawable.light22, R.drawable.light23)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        bgImage = findViewById(R.id.bgImage)
        switchImage = findViewById(R.id.switchImage)
        toggleButton = findViewById(R.id.toggleButton)
        lights = listOf(findViewById(R.id.light1), findViewById(R.id.light2), findViewById(R.id.light3))

        toggleButton.setOnCheckedChangeListener { _, isChecked ->
            setLight(isChecked)
        }
        setLight(toggleButton.isChecked)
    }

    private fun setLight(on: Boolean) {
        bgImage.setImageResource(if (on) R.drawable.bg2 else R.drawable.bg1)
        switchImage.setImageResource(if (on) R.drawable.on else R.drawable.off)
        val res = if (on) lightsOn else lightsOff
        lights.forEachIndexed { i, view -> view.setImageResource(res[i]) }
    }
}
