package hub

import (
	"encoding/json"
	"sync"

	"github.com/gorilla/websocket"
)

// WSEvent is the envelope for all WebSocket messages sent to clients.
type WSEvent struct {
	Event   string `json:"event"`
	JobID   string `json:"jobId"`
	StepID  string `json:"stepId,omitempty"`
	Message string `json:"message"`
}

// Hub manages WebSocket connections keyed by jobId.
type Hub struct {
	mu      sync.RWMutex
	clients map[string][]*websocket.Conn
}

// Global is the singleton hub shared across services.
var Global = &Hub{clients: make(map[string][]*websocket.Conn)}

// Register adds a connection for the given jobId.
func (h *Hub) Register(jobID string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.clients[jobID] = append(h.clients[jobID], conn)
}

// Unregister removes a connection for the given jobId.
func (h *Hub) Unregister(jobID string, conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	conns := h.clients[jobID]
	filtered := conns[:0]
	for _, c := range conns {
		if c != conn {
			filtered = append(filtered, c)
		}
	}
	h.clients[jobID] = filtered
}

// Broadcast sends an event to all connections registered for jobId.
// Disconnected clients are silently removed.
func (h *Hub) Broadcast(jobID string, event WSEvent) {
	data, err := json.Marshal(event)
	if err != nil {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	conns := h.clients[jobID]
	alive := conns[:0]
	for _, c := range conns {
		err := c.WriteMessage(websocket.TextMessage, data)
		if err == nil {
			alive = append(alive, c)
		}
	}
	h.clients[jobID] = alive
}
