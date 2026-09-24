package com.packwise.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.packwise.app.ui.navigation.PackWiseNavGraph
import com.packwise.app.ui.theme.PackWiseTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            PackWiseTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    PackWiseNavGraph()
                }
            }
        }
    }
}
