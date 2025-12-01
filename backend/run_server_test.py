import runpy
from pathlib import Path
server_path = Path(__file__).resolve().parent / 'server.py'
runpy.run_path(str(server_path), run_name='server_import')
print('server module executed')
