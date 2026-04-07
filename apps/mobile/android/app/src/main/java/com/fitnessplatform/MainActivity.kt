package com.fitnessplatform

import android.os.Bundle
import androidx.health.connect.client.PermissionController
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

    /**
     * Health Connect permission launcher — must be registered before onCreate.
     * react-native-health-connect uses this to handle the permission grant result.
     */
    private val healthConnectPermissionDelegate =
        PermissionController.createRequestPermissionResultContract()

    val healthConnectLauncher =
        registerForActivityResult(healthConnectPermissionDelegate) { /* handled by RN module */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Register this activity as the delegate for Health Connect permission requests.
        // Required by react-native-health-connect 3.5.x.
        HealthConnectPermissionDelegate.setPermissionDelegate(this)
    }

    override fun getMainComponentName(): String = "fitnessplatform"

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
