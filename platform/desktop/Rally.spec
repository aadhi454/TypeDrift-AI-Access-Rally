from pathlib import Path
import sys
from PyInstaller.utils.hooks import collect_dynamic_libs, copy_metadata

base = Path(SPECPATH).parents[1]
site = Path(sys.prefix) / 'Lib/site-packages'
data = [(str(base / src), dest) for src,dest in [
    ('dist','dist'), ('ai/model-manifest.json','share/accessrally-ocr'),
    ('ai/licenses','notices/models'), ('THIRD_PARTY_NOTICES.md','notices'),
    ('ai/models/downloads/*.xml','models'), ('ai/models/downloads/*.bin','models')]]
data += copy_metadata('openvino') + copy_metadata('openvino-telemetry')
for file in site.glob('*.dist-info/**/LICENSE*'):
    if file.is_file():
        data.append((str(file), 'notices/'+str(file.parent.relative_to(site))))
for file in Path(sys.base_prefix).glob('LICENSE*'):
    data.append((str(file),'notices/python'))
a = Analysis([str(base/'platform/desktop/launcher.py')], datas=data,
             binaries=collect_dynamic_libs('openvino'), hiddenimports=['openvino._pyopenvino'])
pyz = PYZ(a.pure)
if '--single' in sys.argv:
    exe = EXE(pyz, a.scripts, a.binaries, a.datas, [], name='TypeDrift', console=True, upx=False)
else:
    exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name='TypeDrift', console=True, upx=False)
    coll = COLLECT(exe, a.binaries, a.datas, name='TypeDrift', upx=False)
