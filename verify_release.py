"""Verify release hashes or compare two independent simulation outputs."""
import argparse,gzip,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
TABLES=['sweep.csv.gz','pairs.csv.gz','requests.csv.gz','plans.jsonl.gz','exact.csv.gz','profile_qualification.csv','verification.json']
def digest(file,uncompress=False):
    data=file.read_bytes()
    if uncompress and file.suffix=='.gz':data=gzip.decompress(data)
    return hashlib.sha256(data).hexdigest()
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--compare',nargs=2,type=Path);args=p.parse_args()
    if args.compare:
        a,b=args.compare
        for n in TABLES:
            if digest(a/n,True)!=digest(b/n,True):raise SystemExit('Mismatch: '+n)
        print(f'{len(TABLES)} numerical outputs match byte for byte.')
    else:
        entries=(ROOT/'SHA256SUMS.txt').read_text(encoding='utf8').splitlines()
        for line in entries:
            h,n=line.split('  ',1)
            if digest(ROOT/n)!=h:raise SystemExit('Mismatch: '+n)
        print(f'Verified {len(entries)} release files.')
