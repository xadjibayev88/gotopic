#!/bin/bash
P=$1; for i in 0 1 2 3; do nice -n 12 $P H/ren.py R 480 540 14 $i 4 shod,qiziq,hayron,gurur,yulduz,shubha,befarq,jahl,xavotir,afsus,xotir > log$i.txt 2>&1 & done; wait; echo tugadi
