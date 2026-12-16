#!/bin/bash
set -eu
cd /home/u968429559/neksoft-node/current
set -a
source .env
set +a
# Supervisor owns a non-inherited lock, so concurrent recovery calls cannot
# create duplicate Node processes. Python handles startup backoff and health.
nohup /usr/bin/setsid python3 /home/u968429559/neksoft-node/backend-supervisor.py >/dev/null 2>&1 < /dev/null &
