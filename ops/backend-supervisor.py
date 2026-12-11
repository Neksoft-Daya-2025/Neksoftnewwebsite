#!/usr/bin/env python3
"""Single-instance supervision for the existing per-account Node application."""
import fcntl,http.client,logging,logging.handlers,os,signal,socket,subprocess,time
from pathlib import Path
BASE=Path('/home/u968429559/neksoft-node')
lock=open(BASE/'supervisor.lock','a')
try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
except BlockingIOError:raise SystemExit(0)
log=logging.getLogger('neksoft-supervisor');log.setLevel(logging.INFO)
handler=logging.handlers.RotatingFileHandler(BASE/'supervisor.log',maxBytes=1024*1024,backupCount=2)
handler.setFormatter(logging.Formatter('%(asctime)s %(levelname)s %(message)s'));log.addHandler(handler)
stopping=False
def stop(*_):
 global stopping
 stopping=True
for event in (signal.SIGINT,signal.SIGTERM):signal.signal(event,stop)
def healthy():
 connection=http.client.HTTPConnection('localhost',timeout=2)
 try:
  connection.sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM);connection.sock.settimeout(2)
  connection.sock.connect(str(BASE/'backend.sock'));connection.request('GET','/api/health')
  return connection.getresponse().status==200
 except (OSError,http.client.HTTPException):return False
 finally:connection.close()
def terminate(child):
 if child is not None and child.poll() is None:
  child.terminate()
  try:child.wait(timeout=15)
  except subprocess.TimeoutExpired:child.kill();child.wait()
child=None;failures=0;backoff=1;started=0
log.info('Supervisor started pid=%s',os.getpid())
try:
 with open(BASE/'service.log','ab',buffering=0) as output:
  while not stopping:
   if child is not None and child.poll() is not None:
    log.warning('Backend exited status=%s',child.returncode);child=None
   if healthy():failures=0;backoff=1
   else:
    failures+=1
    if child is None or (failures>=3 and time.monotonic()-started>15):
     terminate(child)
     socket_path=BASE/'backend.sock'
     if socket_path.exists():socket_path.unlink()
     child=subprocess.Popen(['/opt/alt/alt-nodejs24/root/usr/bin/node','server/start.mjs'],cwd=BASE/'current',stdin=subprocess.DEVNULL,stdout=output,stderr=output,close_fds=True)
     started=time.monotonic();failures=0
     log.info('Backend started pid=%s',child.pid)
     # Back off repeated startup failures instead of creating a tight restart loop.
     for _ in range(backoff*5):
      if stopping:break
      time.sleep(.2)
     if child.poll() is not None:backoff=min(backoff*2,30)
   for _ in range(25):
    if stopping:break
    time.sleep(.2)
finally:
 terminate(child);log.info('Supervisor stopped');lock.close()
