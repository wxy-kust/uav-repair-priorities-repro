"""Verify the numerical outputs obtained by running the policy benchmark again."""
import argparse
import gzip
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('recalculated_results', type=Path)
args = parser.parse_args()
expected = Path(__file__).resolve().parent/'results'/'policy'
files = sorted(p for p in expected.iterdir() if p.name != 'sha256.json')
for source in files:
    candidate = args.recalculated_results/source.name
    left, right = source.read_bytes(), candidate.read_bytes()
    if source.suffix == '.gz':
        left, right = gzip.decompress(left), gzip.decompress(right)
    if left != right:
        raise SystemExit('Result differs: ' + source.name)
print(f'All {len(files)} policy study output files agree.')
