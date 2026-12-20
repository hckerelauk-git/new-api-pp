package model

import (
	"fmt"
	"path/filepath"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupConsumeLogTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := filepath.ToSlash(filepath.Join(t.TempDir(), "logs.db")) + "?_pragma=busy_timeout(5000)"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&Log{}))

	oldLogDB := LOG_DB
	LOG_DB = db
	t.Cleanup(func() {
		FlushConsumeLogs(5 * time.Second)
		LOG_DB = oldLogDB
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func TestEnqueueConsumeLogBatchWritesAll(t *testing.T) {
	db := setupConsumeLogTestDB(t)
	const total = 250
	for i := 0; i < total; i++ {
		enqueueConsumeLog(&Log{
			UserId:    1,
			CreatedAt: time.Now().Unix(),
			Type:      LogTypeConsume,
			Content:   fmt.Sprintf("msg-%d", i),
			ModelName: "test-model",
		})
	}
	FlushConsumeLogs(5 * time.Second)

	var count int64
	require.NoError(t, db.Model(&Log{}).Where("type = ?", LogTypeConsume).Count(&count).Error)
	require.EqualValues(t, total, count)
}

func TestFlushConsumeLogsOnEmptyQueue(t *testing.T) {
	_ = setupConsumeLogTestDB(t)
	start := time.Now()
	FlushConsumeLogs(2 * time.Second)
	require.Less(t, time.Since(start), 2*time.Second)
}
