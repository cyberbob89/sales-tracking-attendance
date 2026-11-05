import Foundation
import SwiftData

@Model
final class OutboxTransactionModel {
    @Attribute(.unique) var outboxId: String
    var storeId: String
    var attendanceDate: String // YYYY-MM-DD
    var idempotencyKey: String
    var itemsPayloadJson: String
    var syncStatus: String      // PENDING, SYNCED, REJECTED
    var createdAt: Date
    var lastError: String?

    init(
        outboxId: String = UUID().uuidString,
        storeId: String,
        attendanceDate: String,
        idempotencyKey: String = UUID().uuidString,
        itemsPayloadJson: String,
        syncStatus: String = "PENDING",
        createdAt: Date = Date(),
        lastError: String? = nil
    ) {
        self.outboxId = outboxId
        self.storeId = storeId
        self.attendanceDate = attendanceDate
        self.idempotencyKey = idempotencyKey
        self.itemsPayloadJson = itemsPayloadJson
        self.syncStatus = syncStatus
        self.createdAt = createdAt
        self.lastError = lastError
    }
}
