package model

import (
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
)

const (
	consumeLogQueueSize   = 4096
	consumeLogBatchSize   = 100
	consumeLogFlushPeriod = time.Second
)

var (
	consumeLogQueue     chan *Log
	consumeLogFlushCh   chan chan struct{}
	consumeLogStartOnce sync.Once
)

// startConsumeLogWorker lazily starts the background writer for consume logs.
func startConsumeLogWorker() {
	consumeLogStartOnce.Do(func() {
		consumeLogQueue = make(chan *Log, consumeLogQueueSize)
		consumeLogFlushCh = make(chan chan struct{})
		go consumeLogWorker()
	})
}

func consumeLogWorker() {
	batch := make([]*Log, 0, consumeLogBatchSize)
	ticker := time.NewTicker(consumeLogFlushPeriod)
	defer ticker.Stop()

	flush := func() {
		if len(batch) == 0 {
			return
		}
		writeConsumeLogBatch(batch)
		batch = batch[:0]
	}

	for {
		select {
		case l := <-consumeLogQueue:
			batch = append(batch, l)
			if len(batch) >= consumeLogBatchSize {
				flush()
			}
		case <-ticker.C:
			flush()
		case done := <-consumeLogFlushCh:
			// Drain everything currently queued before acknowledging the flush.
		drain:
			for {
				select {
				case l := <-consumeLogQueue:
					batch = append(batch, l)
					if len(batch) >= consumeLogBatchSize {
						flush()
					}
				default:
					break drain
				}
			}
			flush()
			close(done)
		}
	}
}

func writeConsumeLogBatch(batch []*Log) {
	if LOG_DB == nil {
		return
	}
	if err := LOG_DB.Create(&batch).Error; err != nil {
		common.SysLog("failed to batch record consume logs, falling back to single inserts: " + err.Error())
		for _, l := range batch {
			if singleErr := LOG_DB.Create(l).Error; singleErr != nil {
				common.SysLog("failed to record log: " + singleErr.Error())
			}
		}
	}
}

// enqueueConsumeLog hands a consume log to the background writer.
// When the queue is full it falls back to a synchronous insert so logs are not lost.
func enqueueConsumeLog(l *Log) {
	startConsumeLogWorker()
	select {
	case consumeLogQueue <- l:
	default:
		if LOG_DB == nil {
			return
		}
		if err := LOG_DB.Create(l).Error; err != nil {
			common.SysLog("failed to record log: " + err.Error())
		}
	}
}

// FlushConsumeLogs writes all queued consume logs before returning or timing out.
func FlushConsumeLogs(timeout time.Duration) {
	startConsumeLogWorker()
	done := make(chan struct{})
	timer := time.NewTimer(timeout)
	defer timer.Stop()
	select {
	case consumeLogFlushCh <- done:
	case <-timer.C:
		return
	}
	select {
	case <-done:
	case <-timer.C:
	}
}
