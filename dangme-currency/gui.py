"""
DANGME CURRENCY CONVERTER — Desktop GUI (Tkinter)
===================================================
Run: python gui.py
"""

import tkinter as tk
from tkinter import ttk, messagebox
from converter import (
    convert, show_all, get_units_list, get_table_data,
    CATEGORIES, CAT_COLORS, STRING_MULTS
)


class DangmeCurrencyGUI:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Dangme Currency Converter")
        self.root.geometry("780x620")
        self.root.minsize(640, 480)

        units = get_units_list()
        self.unit_names = [u["name"] for u in units]
        self.unit_info = {u["name"]: u for u in units}

        # Group by category
        self.cat_units = {}
        for u in units:
            self.cat_units.setdefault(u["category"], []).append(u["name"])

        self._build_ui()
        self._show_welcome()

    def _build_ui(self):
        # Notebook (tabs)
        self.notebook = ttk.Notebook(self.root)
        self.notebook.pack(fill=tk.BOTH, expand=True, padx=8, pady=8)

        # ── Tab 1: Convert ──
        self.tab_convert = ttk.Frame(self.notebook)
        self.notebook.add(self.tab_convert, text="Convert")
        self._build_convert_tab()

        # ── Tab 2: Show All ──
        self.tab_showall = ttk.Frame(self.notebook)
        self.notebook.add(self.tab_showall, text="Show All")
        self._build_showall_tab()

        # ── Tab 3: Table ──
        self.tab_table = ttk.Frame(self.notebook)
        self.notebook.add(self.tab_table, text="Reference Table")
        self._build_table_tab()

    def _build_convert_tab(self):
        frame = ttk.Frame(self.tab_convert, padding=16)
        frame.pack(fill=tk.BOTH, expand=True)

        # Input row
        row1 = ttk.Frame(frame)
        row1.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(row1, text="Amount:").pack(side=tk.LEFT, padx=(0, 8))
        self.c_amt = ttk.Entry(row1, width=10, font=("Consolas", 11))
        self.c_amt.insert(0, "1")
        self.c_amt.pack(side=tk.LEFT, padx=(0, 16))

        ttk.Label(row1, text="From:").pack(side=tk.LEFT, padx=(0, 4))
        self.c_from = ttk.Combobox(row1, values=self.unit_names, width=16, state="readonly")
        self.c_from.set("shilling")
        self.c_from.pack(side=tk.LEFT, padx=(0, 8))

        ttk.Label(row1, text="To:").pack(side=tk.LEFT, padx=(0, 4))
        self.c_to = ttk.Combobox(row1, values=self.unit_names, width=16, state="readonly")
        self.c_to.set("penny")
        self.c_to.pack(side=tk.LEFT, padx=(0, 8))

        ttk.Button(row1, text="Convert", command=self._do_convert, width=10).pack(side=tk.LEFT, padx=(8, 0))

        # Swap button
        ttk.Button(row1, text="⇄ Swap", command=self._swap, width=6).pack(side=tk.LEFT, padx=(8, 0))

        # Result area
        self.c_result = tk.Text(frame, height=6, font=("Consolas", 11), wrap=tk.WORD,
                                 relief=tk.SUNKEN, borderwidth=1, bg="#f0fdf4")
        self.c_result.pack(fill=tk.BOTH, expand=True, pady=(12, 0))

    def _build_showall_tab(self):
        frame = ttk.Frame(self.tab_showall, padding=16)
        frame.pack(fill=tk.BOTH, expand=True)

        row1 = ttk.Frame(frame)
        row1.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(row1, text="Amount:").pack(side=tk.LEFT, padx=(0, 8))
        self.s_amt = ttk.Entry(row1, width=10, font=("Consolas", 11))
        self.s_amt.insert(0, "1")
        self.s_amt.pack(side=tk.LEFT, padx=(0, 16))

        ttk.Label(row1, text="Unit:").pack(side=tk.LEFT, padx=(0, 4))
        self.s_unit = ttk.Combobox(row1, values=self.unit_names, width=16, state="readonly")
        self.s_unit.set("cedi")
        self.s_unit.pack(side=tk.LEFT, padx=(0, 8))

        ttk.Button(row1, text="Show All", command=self._do_showall, width=10).pack(side=tk.LEFT, padx=(8, 0))

        self.s_result = tk.Text(frame, height=20, font=("Consolas", 10), wrap=tk.WORD,
                                 relief=tk.SUNKEN, borderwidth=1)
        self.s_result.pack(fill=tk.BOTH, expand=True, pady=(12, 0))

    def _build_table_tab(self):
        frame = ttk.Frame(self.tab_table, padding=16)
        frame.pack(fill=tk.BOTH, expand=True)

        text = tk.Text(frame, font=("Consolas", 10), wrap=tk.NONE, relief=tk.SUNKEN, borderwidth=1)
        text.pack(fill=tk.BOTH, expand=True)

        # Build table text
        lines = []
        lines.append("=" * 76)
        lines.append("  DANGME CURRENCY CONVERSION TABLE  (1 string = 40 cowries)")
        lines.append("=" * 76)
        lines.append(f"{'Unit':<20} {'Cowries':<10} {'Dangme':<16} {'Category':<20} {'Note'}")
        lines.append("-" * 76)
        for u in get_units_list():
            lines.append(f"{u['name']:<20} {u['cowries']:<10} {u['dangme']:<16} {u['category']:<20} {u['note']}")

        lines.append("")
        lines.append("-" * 76)
        lines.append(f"{'Dangme String Multiples':^76}")
        lines.append("-" * 76)
        lines.append(f"{'Dangme':<22} {'Strings':<10} {'Cowries':<10} {'Equivalent'}")
        lines.append("-" * 72)
        for sm_name, strs, brit in STRING_MULTS:
            lines.append(f"{sm_name:<22} {strs:<10} {strs*40:<10} {brit}")

        text.insert(tk.END, "\n".join(lines))
        text.config(state=tk.DISABLED)

        sb_y = ttk.Scrollbar(frame, orient=tk.VERTICAL, command=text.yview)
        sb_y.pack(side=tk.RIGHT, fill=tk.Y)
        text.configure(yscrollcommand=sb_y.set)
        sb_x = ttk.Scrollbar(frame, orient=tk.HORIZONTAL, command=text.xview)
        sb_x.pack(side=tk.BOTTOM, fill=tk.X)
        text.configure(xscrollcommand=sb_x.set)

    def _show_welcome(self):
        msg = ("Dangme Currency Converter\n"
               "=========================\n\n"
               "Select a tab above to get started.\n\n"
               "• Convert: pick amount, source unit, and target unit\n"
               "• Show All: see a value expressed in ALL units\n"
               "• Reference Table: complete conversion table\n\n"
               f"Loaded {len(self.unit_names)} units across {len(self.cat_units)} categories.")
        self.c_result.insert(tk.END, msg)

    def _do_convert(self):
        try:
            amt = float(self.c_amt.get().strip())
        except ValueError:
            messagebox.showerror("Error", "Invalid amount")
            return
        if amt <= 0:
            messagebox.showerror("Error", "Amount must be positive")
            return

        from_u = self.c_from.get()
        to_u = self.c_to.get()
        if not from_u or not to_u:
            messagebox.showerror("Error", "Select both units")
            return
        if from_u == to_u:
            messagebox.showerror("Error", "Source and target are the same")
            return

        try:
            result = convert(amt, from_u, to_u)
            fi = self.unit_info.get(from_u, {})
            ti = self.unit_info.get(to_u, {})
            fd = f" ({fi.get('dangme', '')})" if fi.get('dangme', '') and fi.get('dangme', '') != '-' else ""
            td = f" ({ti.get('dangme', '')})" if ti.get('dangme', '') and ti.get('dangme', '') != '-' else ""
            self.c_result.delete(1.0, tk.END)
            self.c_result.insert(tk.END, f"{amt} {from_u}{fd} = {result:.6g} {to_u}{td}")
        except ValueError as e:
            messagebox.showerror("Error", str(e))

    def _swap(self):
        f = self.c_from.get()
        t = self.c_to.get()
        self.c_from.set(t)
        self.c_to.set(f)

    def _do_showall(self):
        try:
            amt = float(self.s_amt.get().strip())
        except ValueError:
            messagebox.showerror("Error", "Invalid amount")
            return
        if amt <= 0:
            messagebox.showerror("Error", "Amount must be positive")
            return

        unit = self.s_unit.get()
        if not unit:
            messagebox.showerror("Error", "Select a unit")
            return

        try:
            data = show_all(amt, unit)
            self.s_result.delete(1.0, tk.END)
            lines = []
            lines.append(f"{data['amount']} {data['unit']} ({data['dangme_label']}) = {data['total_cowries']:.0f} cowries")
            lines.append("=" * 76)
            lines.append(f"{'Unit':<20} {'Value':<14} {'Dangme':<14} {'Category':<18} {'Note'}")
            lines.append("-" * 76)
            for row in data["rows"]:
                if row["value"] < 0.0001:
                    continue
                lines.append(f"{row['name']:<20} {row['value']:<14.6g} {row['dangme']:<14} {row['category']:<18} {row['note']}")

            lines.append("")
            lines.append("── Dangme String Multiples ──")
            lines.append(f"{'Dangme':<22} {'Value':<12} {'Note'}")
            for sm in data["string_rows"]:
                lines.append(f"{sm['name']:<22} {sm['value']:<12.6g} ({sm['note']})")

            s = data["summary"]
            lines.append("")
            lines.append(f"Summary: {s['cowries']:.0f} cowries = {s['age']:.0f} age = {s['meu']:.2f} meu = "
                         f"{s['strings']:.2f} strings = {s['pence']:.4f} pence = {s['shillings']:.4f} shillings = "
                         f"{s['pounds']:.4f} pounds")

            self.s_result.insert(tk.END, "\n".join(lines))
        except ValueError as e:
            messagebox.showerror("Error", str(e))

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    app = DangmeCurrencyGUI()
    app.run()
