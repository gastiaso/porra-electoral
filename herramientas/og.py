# Genera web/img/og-portada.png y web/img/og-porra.png (1200x630) a partir de og.html. Requiere playwright (pip).
# Uso: python3 herramientas/og.py   (desde la raíz del proyecto)
# Sin playwright, una sola imagen con Chrome sin ventana (Windows, desde la raíz):
#   chrome --headless=new --user-data-dir=<carpeta temporal> --allow-file-access-from-files --hide-scrollbars
#     --window-size=1200,630 --virtual-time-budget=3000 --screenshot=web\img\og-portada.png "file:///<ruta>/herramientas/og.html?v=portada"
# Si cambia la imagen, cambiar también el ?v= de og:image en la página, para que las redes no sirvan la antigua.
import pathlib
from playwright.sync_api import sync_playwright
raiz = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    for v in ('portada', 'porra'):
        pg.goto((raiz / 'herramientas' / 'og.html').as_uri() + f'?v={v}'); pg.wait_for_timeout(500)
        pg.screenshot(path=str(raiz / 'web' / 'img' / f'og-{v}.png'))
    b.close()
print('hecho')
