---
name: currency-system-update
description: Updated game_currency.py to implement historically accurate Dangme currency system with cowries, farthings, pennies, strings, tɔkpoo units and conversion methods.
metadata:
  type: project
---

Updated game_currency.py to replace the simplified currency system with a historically accurate model that includes all requested units while maintaining backward compatibility with existing API. The get_question method still returns the same format for the frontend, but internal conversion now uses the defined unit factors. Added methods for conversion between any unit and representation in hierarchical form.