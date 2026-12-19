"""Precompute the original text generator once. Only the Lab requests this sequence."""
from contextlib import closing
from pathlib import Path
import struct

from projects.ellipses.AreaOfEllipse import WarAndPeacePseudoRandomNumberGenerator


if __name__ == "__main__":
    generator = WarAndPeacePseudoRandomNumberGenerator(20)
    with closing(generator.infile):
        # Legacy coordinates round each random number to three decimal places.
        values = [round(generator.generate_random_number() * 1000) for _ in range(10_000)]
    target = Path("web/public/book-draws.u16")
    target.write_bytes(struct.pack("<10000H", *values))
