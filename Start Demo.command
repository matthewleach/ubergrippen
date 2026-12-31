#!/bin/bash
# Double-click to play with the Übergrippen demo. Close this window to stop it.
cd "$(dirname "$0")"
PORT=8123
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
( sleep 1; open "http://localhost:$PORT/" ) &
echo ""
echo "  Übergrippen demo is running."
echo "  On this Mac:   http://localhost:$PORT"
[ -n "$IP" ] && echo "  On your phone: http://$IP:$PORT   (phone must be on the same Wi-Fi)"
echo ""
echo "  Close this window to stop it."
echo ""
python3 -m http.server $PORT
