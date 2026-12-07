import { useState } from "react";

import { Chip, ChipRow, DatePickerSheet } from "@/components/ui";
import { formatDate, isSameDay, yesterday } from "@/lib/dates";

type DateFieldProps = {
  value: Date;
  onChange: (date: Date) => void;
};

// Pilihan tanggal: "Hari ini" / "Kemarin" / "Pilih tanggal" (kalender DatePickerSheet).
// Logikanya sama dengan bagian tanggal di TransactionForm, dijadikan komponen supaya bisa
// dipakai ulang di form hutang & split bill. Ini "controlled component": nilainya dipegang
// halaman (props value + onChange), seperti <input value onChange> di React web.
export function DateField({ value, onChange }: DateFieldProps) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const isToday = isSameDay(value, new Date());
  const isYesterday = isSameDay(value, yesterday());
  const isOtherDate = !isToday && !isYesterday;

  const chips = [
    { label: "Today", selected: isToday, onPress: () => onChange(new Date()) },
    { label: "Yesterday", selected: isYesterday, onPress: () => onChange(yesterday()) },
    {
      label: isOtherDate ? formatDate(value) : "Pick a date",
      selected: isOtherDate,
      onPress: () => setIsPickerOpen(true),
    },
  ];

  return (
    <>
      <ChipRow>
        {chips.map((chip) => (
          <Chip key={chip.label} label={chip.label} selected={chip.selected} onPress={chip.onPress} />
        ))}
      </ChipRow>
      {isPickerOpen && (
        <DatePickerSheet
          value={value}
          // Transaksi tidak boleh di masa depan.
          maximumDate={new Date()}
          onConfirm={(date) => {
            onChange(date);
            setIsPickerOpen(false);
          }}
          onCancel={() => setIsPickerOpen(false)}
        />
      )}
    </>
  );
}
