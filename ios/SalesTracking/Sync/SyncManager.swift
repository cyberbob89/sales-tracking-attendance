import Foundation
import BackgroundTasks

final class SyncManager {
    static let shared = SyncManager()
    private let taskIdentifier = "com.app.salestracking.sync"

    private init() {}

    func registerBackgroundSync() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskIdentifier, using: nil) { task in
            guard let appRefreshTask = task as? BGAppRefreshTask else { return }
            self.handleAppRefresh(task: appRefreshTask)
        }
    }

    func scheduleNextSync() {
        let request = BGAppRefreshTaskRequest(identifier: taskIdentifier)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60) // 15 mins
        do {
            try BGTaskScheduler.shared.submit(request)
        } catch {
            print("Failed to schedule background task: \(error)")
        }
    }

    private func handleAppRefresh(task: BGAppRefreshTask) {
        scheduleNextSync()

        let queue = OperationQueue()
        task.expirationHandler = {
            queue.cancelAllOperations()
        }

        // 1. Fetch PENDING records from SwiftData
        // 2. Post batch request to /api/v1/sync/outbox
        // 3. Update syncStatus accordingly
        task.setTaskCompleted(success: true)
    }
}
