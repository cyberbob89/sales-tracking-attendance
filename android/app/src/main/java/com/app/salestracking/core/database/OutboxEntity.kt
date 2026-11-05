package com.app.salestracking.core.database

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "outbox_transactions")
data class OutboxEntity(
    @PrimaryKey
    val outboxId: String,
    val storeId: String,
    val attendanceDate: String, // YYYY-MM-DD
    val idempotencyKey: String,
    val itemsJson: String,      // Serialized List<SellOutItemInput>
    val status: String,         // PENDING, SYNCED, REJECTED
    val createdAt: Long = System.currentTimeMillis(),
    val errorMessage: String? = null
)
