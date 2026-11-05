package com.app.salestracking.navigation

sealed class Screen(val route: String, val title: String) {
    object Home : Screen("home", "Home")
    object CheckIn : Screen("check_in", "Check-In")
    object History : Screen("history", "History")
    object Achievements : Screen("achievements", "Pencapaian")
    object Profile : Screen("profile", "Profile")
}
