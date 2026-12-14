package com.packwise.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.packwise.app.data.MockData
import com.packwise.app.data.OfficerRole
import com.packwise.app.ui.screens.*

@Composable
fun PackWiseNavGraph() {
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: "splash"

    // Authentication state
    var isAuthenticated by remember { mutableStateOf(false) }

    // Determine if bottom nav should be shown
    val showBottomNav = isAuthenticated && currentRoute in listOf(
        "dashboard",
        "inspections",
        "new_inspection",
        "reports_list",
        "profile"
    )

    Scaffold(
        bottomBar = {
            if (showBottomNav) {
                NiyamakBottomNavBar(
                    currentRoute = currentRoute,
                    onNavigate = { route ->
                        navController.navigate(route) {
                            popUpTo("dashboard") {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = "splash",
            modifier = Modifier.padding(innerPadding)
        ) {
            // ── Auth Flow ──
            composable("splash") {
                SplashScreen(
                    onNavigateToLogin = {
                        navController.navigate("login") {
                            popUpTo("splash") { inclusive = true }
                        }
                    }
                )
            }
            
            composable("login") {
                LoginScreen(
                    onLoginSuccess = {
                        isAuthenticated = true
                        navController.navigate("dashboard") {
                            popUpTo("login") { inclusive = true }
                        }
                    }
                )
            }

            // ── Inspector Flow ──
            composable("dashboard") {
                DashboardScreen(
                    onNewInspection = { navController.navigate("new_inspection") },
                    onInspectionClick = { id -> navController.navigate("inspection_detail/$id") },
                    onViewAllInspections = { 
                        navController.navigate("inspections") {
                            popUpTo("dashboard") { saveState = true }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
            
            composable("inspections") {
                InspectionsListScreen(
                    onInspectionClick = { id -> navController.navigate("inspection_detail/$id") },
                    onNewInspection = { navController.navigate("new_inspection") }
                )
            }
            
            composable("new_inspection") {
                val newId = "insp_${System.currentTimeMillis()}"
                CaptureImagesScreen(
                    inspectionId = newId,
                    onBack = { navController.popBackStack() },
                    onProceedToAnalysis = { inspId -> navController.navigate("analyzing/$inspId") }
                )
            }
            
            composable(
                route = "capture_images/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                CaptureImagesScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() },
                    onProceedToAnalysis = { inspId -> navController.navigate("analyzing/$inspId") }
                )
            }

            composable(
                route = "analyzing/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                AnalyzingScreen(
                    inspectionId = id,
                    onAnalysisComplete = { inspId ->
                        navController.navigate("extracted_declarations/$inspId") {
                            popUpTo("dashboard") { inclusive = false }
                        }
                    }
                )
            }

            composable(
                route = "extracted_declarations/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                ExtractedDeclarationsScreen(
                    inspectionId = id,
                    onBack = { 
                        navController.navigate("dashboard") {
                            popUpTo("dashboard") { inclusive = true }
                        }
                    },
                    onProceedToFindings = { inspId -> navController.navigate("findings/$inspId") }
                )
            }
            
            composable(
                route = "findings/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                FindingsScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() },
                    onEvidenceReview = { inspId, findingId -> navController.navigate("evidence_review/$inspId/$findingId") },
                    onProceedToReview = { inspId -> navController.navigate("review_submit/$inspId") },
                    onPushToCommandNode = { _ ->
                        navController.navigate("dashboard") {
                            popUpTo("dashboard") { inclusive = true }
                        }
                    }
                )
            }

            composable(
                route = "evidence_review/{inspId}/{findingId}",
                arguments = listOf(
                    navArgument("inspId") { type = NavType.StringType },
                    navArgument("findingId") { type = NavType.StringType }
                )
            ) { backStackEntry ->
                val inspId = backStackEntry.arguments?.getString("inspId") ?: ""
                val findingId = backStackEntry.arguments?.getString("findingId") ?: ""
                EvidenceReviewScreen(
                    inspectionId = inspId,
                    findingId = findingId,
                    onBack = { navController.popBackStack() }
                )
            }

            composable(
                route = "review_submit/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                ReviewAndSubmitScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() },
                    onViewFindings = { inspId -> navController.navigate("findings/$inspId") },
                    onFinalize = { inspId -> 
                        navController.navigate("report_preview/$inspId") {
                            popUpTo("dashboard")
                        }
                    }
                )
            }

            // ── Shared Screens ──
            composable(
                route = "inspection_detail/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                InspectionDetailScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() },
                    onNavigateToReport = { inspId -> navController.navigate("report_preview/$inspId") }
                )
            }

            composable("reports_list") {
                ReportsListScreen(
                    onReportClick = { id -> navController.navigate("report_preview/$id") }
                )
            }
            
            composable(
                route = "report_preview/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                ReportPreviewScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() }
                )
            }
            
            composable("profile") {
                ProfileScreen(
                    onSignOut = {
                        isAuthenticated = false
                        navController.navigate("login") {
                            popUpTo(0) { inclusive = true }
                        }
                    }
                )
            }
            
            composable("draft_offline") {
                DraftOfflineScreen(
                    onBack = { navController.popBackStack() },
                    onRetry = { /* Trigger sync */ }
                )
            }
            
            composable(
                route = "listing_comparison/{id}",
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { backStackEntry ->
                val id = backStackEntry.arguments?.getString("id") ?: ""
                ListingComparisonScreen(
                    inspectionId = id,
                    onBack = { navController.popBackStack() }
                )
            }
        }
    }
}
