import SwiftUI

struct MainTabView: View {
    @State private var selectedTab = 0

    var body: some View {
        TabView(selection: $selectedTab) {
            PlaceholderTabView(title: "Home & Progres Target", icon: "house.fill")
                .tabItem {
                    Label("Home", systemImage: "house.fill")
                }
                .tag(0)

            PlaceholderTabView(title: "Absensi Check-In (GPS)", icon: "location.fill")
                .tabItem {
                    Label("Check-In", systemImage: "location.fill")
                }
                .tag(1)

            PlaceholderTabView(title: "Riwayat Absensi & Omset", icon: "clock.arrow.circlepath")
                .tabItem {
                    Label("History", systemImage: "clock.arrow.circlepath")
                }
                .tag(2)

            PlaceholderTabView(title: "Histori & Grafik Pencapaian", icon: "chart.bar.fill")
                .tabItem {
                    Label("Pencapaian", systemImage: "chart.bar.fill")
                }
                .tag(3)

            PlaceholderTabView(title: "Profil & Bantuan IT", icon: "person.crop.circle")
                .tabItem {
                    Label("Profile", systemImage: "person.crop.circle")
                }
                .tag(4)
        }
        .tint(Color.green)
    }
}

struct PlaceholderTabView: View {
    let title: String
    let icon: String

    var body: some View {
        ZStack {
            Color(red: 0.02, green: 0.04, blue: 0.08)
                .ignoresSafeArea()

            VStack(spacing: 16) {
                Image(systemName: icon)
                    .font(.system(size: 48))
                    .foregroundColor(.green)

                Text(title)
                    .font(.headline)
                    .foregroundColor(.white)

                Text("SwiftUI + Clean Architecture MVVM")
                    .font(.subheadline)
                    .foregroundColor(.gray)
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 16)
                    .fill(Color(red: 0.06, green: 0.09, blue: 0.16))
            )
            .padding()
        }
    }
}
