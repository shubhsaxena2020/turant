"""Prepare seeded human clips for voice2_asr.py --dataset. Audio stays gitignored."""
import hashlib
import json
import random
import tarfile
from pathlib import Path

import requests

CACHE = Path(__file__).resolve().parent/'audio/voice2-dataset'
FLEURS = 'https://huggingface.co/datasets/google/fleurs/resolve/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/hi_in/'
NPTEL = 'https://github.com/AI4Bharat/NPTEL2020-Indian-English-Speech-Dataset/releases/download/v0.1/nptel-pure-set.tar.gz'
SEED = 1930
COUNT = 100


def download(url, name):
    dst = CACHE/name
    if dst.is_file():
        return dst
    part = dst.with_suffix('.part')
    with requests.get(url, stream=True, timeout=(15, 60)) as r:
        r.raise_for_status()
        with part.open('wb') as f:
            for chunk in r.iter_content(1024*1024):
                f.write(chunk)
    part.replace(dst)
    return dst


def hindi():
    tsv = download(FLEURS+'test.tsv', 'hi.tsv')
    refs = {r[1]: r[3] for r in (line.split('\t') for line in tsv.read_text(encoding='utf8').splitlines()) if r[3].strip()}
    selected = set(random.Random(SEED).sample(sorted(refs), COUNT))
    rows = []
    with tarfile.open(download(FLEURS+'audio/test.tar.gz', 'hi.tar.gz'), 'r|gz') as archive:
        for member in archive:
            name = Path(member.name).name
            if name not in selected or not member.isfile():
                continue
            data = archive.extractfile(member).read()
            dest = 'hi-'+name
            (CACHE/dest).write_bytes(data)
            rows.append(dict(id=Path(dest).stem, file=dest, text=refs[name], lang='hi', condition='human-test',
                             source='Google FLEURS hi_in test', sha256=hashlib.sha256(data).hexdigest()))
    return sorted(rows, key=lambda r:r['id'])


def english():
    path = download(NPTEL, 'en.tar.gz')
    refs = {}
    # Get the sampling frame from the corrected (human-annotated) references.
    with tarfile.open(path, 'r|gz') as archive:
        for member in archive:
            if member.name.startswith('nptel-pure/corrected_txt/') and member.isfile():
                value = archive.extractfile(member).read().decode('utf8').strip()
                if value:
                    refs[Path(member.name).stem] = value
    selected = set(random.Random(SEED).sample(sorted(refs), COUNT))
    attrs, rows = {}, []
    with tarfile.open(path, 'r|gz') as archive:
        for member in archive:
            name = Path(member.name)
            if name.stem not in selected or not member.isfile():
                continue
            if name.parent.name == 'metadata':
                meta = json.load(archive.extractfile(member))['metadata']
                attrs[name.stem] = dict(title=meta['title'], uploader=meta['uploader'], url=meta['webpage_url'])
            elif name.parent.name == 'wav':
                data = archive.extractfile(member).read()
                dest = 'en-'+name.name
                (CACHE/dest).write_bytes(data)
                rows.append(dict(id='en-'+name.stem, file=dest, text=refs[name.stem], lang='en', condition='human-pure-set',
                                 source='AI4Bharat NPTEL2020 v0.1', sha256=hashlib.sha256(data).hexdigest()))
    for row in rows:
        row['attribution'] = attrs[row['id'][3:]]
    return sorted(rows, key=lambda r:r['id'])


if __name__ == '__main__':
    CACHE.mkdir(exist_ok=True, parents=True)
    hi, en = hindi(), english()
    assert len(hi) == len(en) == COUNT
    rows = [row for pair in zip(hi,en) for row in pair]
    dest = CACHE/'manifest.json'
    dest.write_text(json.dumps(rows, ensure_ascii=False, indent=2)+'\n',encoding='utf8')
    print(f'Prepared {len(hi)} Hindi and {len(en)} Indian English utterances in {dest}.')
