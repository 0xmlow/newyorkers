#!/bin/zsh
cd "${0:A:h}" || exit 1
python3 server.py &
pid=$!
trap 'kill "$pid" 2>/dev/null' EXIT
sleep 1
kill -0 "$pid" && open http://127.0.0.1:8765/
wait "$pid"
