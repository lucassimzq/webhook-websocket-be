package ws

import (
	"net/http"

	"encore.app/hub"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// WebSocketHandler upgrades GET /ws?jobId=xxx to a WebSocket connection
// and streams all events for that job to the client.
//
//encore:api public raw method=GET path=/ws
func WebSocketHandler(w http.ResponseWriter, req *http.Request) {
	jobID := req.URL.Query().Get("jobId")
	if jobID == "" {
		http.Error(w, "jobId query param required", http.StatusBadRequest)
		return
	}

	conn, err := upgrader.Upgrade(w, req, nil)
	if err != nil {
		return
	}

	hub.Global.Register(jobID, conn)
	defer func() {
		hub.Global.Unregister(jobID, conn)
		conn.Close()
	}()

	// Keep connection alive; drain client pings/control frames.
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			break
		}
	}
}
