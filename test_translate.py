import sys
sys.path.insert(0, '.')
from number_translator import number_translator
for n in [1,2,3,4,5,6,7,8,9,10,11,12,20,21,30,100,101,1000,1001]:
    print(f"{n} -> {number_translator.translate(n)}")