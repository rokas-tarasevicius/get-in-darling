"""Collect the openly licensed originals into data/work/fleet/source. From the repo root: python3 -B tools/assets/vehicles/adapt/fetch.py [name ...]
Objaverse files come from Hugging Face, CARLA files from the project's own content repository. Neither needs a login."""
from pathlib import Path
import gzip
import json
import sys
import urllib.parse
import urllib.request
import unreal

work = Path(__file__).resolve().parents[4] / 'data/work/fleet'; source, cache = work / 'source', work / 'cache'
objaverse = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
carla = 'https://bitbucket.org/carla-simulator/carla-content/raw/0.9.15/Static/'

# Each was checked on its author's own page on 24 December 2026: CC BY 4.0, the author's own work.
MODELS = dict(
    tucson='7674a3bd168a451daf73fc0a33d39589', countryman='8d5fd459a54d4a529c2be4c7ac444b01', ducato='8a651ad182414bb0a8b6c6d8d5bd7c01',
    q7='65917c52e0b24f1289126128600ed7aa', duster='30bc2e09de66426bb67be72c95fa2476', micra17='66aa00a8fd2c44498d1541c399df3673',
    s90='9462b07c10244fd4a28d86846dc9e3a9', hondae='814cf3f8cfd64594b1c4f96e873c3cef', abarth='c14dac5368f94dc886dbdd78e0cd9644', shc='cfaabdec76a74b68a48ba5657b6d9aee')

# body, extra static meshes (name, path, bone they hang from, slot names), colour pictures by slot
UNREAL = dict(
    sprinter=('Truck/Sprinter/SK_Sprinter', [
        ('DoorL', 'Truck/Sprinter/SM_Sprinter_DoorL', 'Door_L', ['MI_BodyWork_Sprinter', 'MI_Details1_Sprinter', 'MI_Details2_Sprinter']), ('DoorR', 'Truck/Sprinter/SM_Sprinter_DoorR', 'Door_R', ['MI_BodyWork_Sprinter', 'MI_Details1_Sprinter', 'MI_Details2_Sprinter']),
        ('DoorGlassL', 'Truck/Sprinter/SM_DoorL_Sprinter_Ext1_DoorL', None, ['Glass']), ('DoorGlassR', 'Truck/Sprinter/SM_DoorR_Sprinter_Ext1_DoorR', None, ['Glass']),
        ('Glass', 'Truck/Sprinter/SM_Glass_Sprinter_Ext1', None, ['LampGlass', 'Glass']), ('Lamps', 'Truck/Sprinter/SM_Sprinter_Lights', None, ['Lamps'])],
        dict(MI_Details1_Sprinter='Truck/Sprinter/T_Details_Sprinter_d', MI_Details2_Sprinter='Truck/Sprinter/T_Details2_Sprinter_d')),
    hgv=('Truck/European_HGV/SK_European_HGV', [
        ('DoorL', 'Truck/European_HGV/SM_DoorL_European_HGV', 'Door_L', ['MI_Bodywork_European_HGV', 'MI_Details01_European_HGV']), ('DoorR', 'Truck/European_HGV/SM_DoorR_European_HGV', 'Door_R', ['MI_Bodywork_European_HGV', 'MI_Details01_European_HGV']),
        ('DoorGlassL', 'Truck/European_HGV/Glasses/Glasses_Lights_Truck_Window_ext1_L', None, ['Glass']), ('DoorGlassR', 'Truck/European_HGV/Glasses/Glasses_Lights_Truck_Window_ext1_R', None, ['Glass']),
        ('Glass', 'Truck/European_HGV/Glasses/Glasses_Lights_Truck_Glass_EXT1', None, ['Glass', 'LampGlass']), ('Lamps', 'Truck/European_HGV/SM_Lights_European_HGV', None, ['Lamps'])],
        dict(MI_Details01_European_HGV='Truck/European_HGV/textures/T_Truck_Details1_d', MI_Details02_European_HGV='Truck/European_HGV/textures/T_Truck_Details2_d')),
    fire=('Truck/Firetruck/SK_Firetruck', [
        ('DoorL', 'Truck/Firetruck/SM_FireTruck_DoorL', 'Door_L', ['MI_BodyWokr_FireTruck', 'MI_Details01_FireTruck']), ('DoorR', 'Truck/Firetruck/SM_FireTruck_DoorR', 'Door_R', ['MI_BodyWokr_FireTruck', 'MI_Details01_FireTruck']),
        ('DoorGlassL', 'Truck/Firetruck/Glass_Door_Ext1_L', None, ['Glass']), ('DoorGlassR', 'Truck/Firetruck/Glass_Door_Ext1_R', None, ['Glass']),
        ('Glass', 'Truck/Firetruck/Glass_EXT1', None, ['LampGlass', 'SideGlass', 'Glass']), ('Lamps', 'Truck/Firetruck/SM_FireTruck_Lights', None, ['Lamps', 'Sirens'])],
        dict(MI_BodyWokr_FireTruck='Truck/Firetruck/T_Bodywork_Firetruck_d', MI_Details01_FireTruck='Truck/Firetruck/T_Details1_Firetruck_d', MI_Details02_FireTruck='Truck/Firetruck/T_Details2_Firetruck_d')),
    )

def get(url, path):
    if path.exists() and path.stat().st_size: return path
    path.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300) as r: path.write_bytes(r.read())
    print(path.name, path.stat().st_size, 'bytes', flush=True); return path

def package(path): return get(carla + urllib.parse.quote(path) + '.uasset', cache / (path.replace('/', '-') + '.uasset'))

def main(names):
    source.mkdir(parents=True, exist_ok=True); wanted = [n for n in MODELS if (not names or n in names) and not any((source / f'{n}{k}.glb').exists() for k in ('', '-light'))]
    if wanted:
        paths = json.load(gzip.open(get(objaverse + 'object-paths.json.gz', cache / 'object-paths.json.gz')))
        for n in wanted: get(objaverse + paths[MODELS[n]], source / f'{n}.glb')
    for n, (body, extras, pictures) in UNREAL.items():
        if names and n not in names or (source / f'{n}.glb').exists(): continue
        parts, bones = unreal.skeletal(package(body))
        for node, path, bone, slots in extras:
            shift = bones[bone] if bone else 0
            parts += [(node, slots[min(k, len(slots) - 1)], p + shift, nn, uv, f) for k, p, nn, uv, f in unreal.static(package(path))]
        unreal.write(source / f'{n}.glb', parts, dict(source='https://bitbucket.org/carla-simulator/carla-content', licence='CC-BY-4.0'))
        for slot, path in pictures.items(): unreal.picture(package(path)).resize((1024, 1024), 0).save(source / f'{n}-{slot}.png')
        print(n, sum(len(p[5]) for p in parts), 'triangles')

if __name__ == '__main__': main(sys.argv[1:])
