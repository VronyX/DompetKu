import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Pressable, Text, View } from "react-native";

import { formStyles } from "@/components/formStyles";
import { formatDate, isSameDay, yesterday } from "@/lib/dates";

type DateFieldProps = {
  value: Date;
  onChange: (date: Date) => void;
};

// Pilihan tanggal: "Hari ini" / "Kemarin" / "Pilih tanggal" (kalender Android).
// Logikanya sama dengan bagian tanggal di TransactionForm, dijadikan komponen supaya bisa
// dipakai ulang di form hutang & split bill. Ini "controlled component": nilainya dipegang
// halaman (props value + onChange), seperti <input value onChange> di React web.
export function DateField({ value, onChange }: DateFieldProps) {
  const isToday = isSameDay(value, new Date());
  const isYesterday = isSameDay(value, yesterday());
  const isOtherDate = !isToday && !isYesterday;

  function openDatePicker() {
    DateTimePickerAndroid.open({
      value,
      mode: "date",
      maximumDate: new Date(),
      onValueChange: (_event, date) => onChange(date),
    });
  }

  const chips = [
    { label: "Hari ini", selected: isToday, onPress: () => onChange(new Date()) },
    { label: "Kemarin", selected: isYesterday, onPress: () => onChange(yesterday()) },
    {
      label: isOtherDate ? formatDate(value) : "Pilih tanggal",
      selected: isOtherDate,
      onPress: openDatePicker,
    },
  ];

  return (
    <View style={formStyles.chipRow}>
      {chips.map((chip) => (
        <Pressable
          key={chip.label}
          style={[formStyles.chip, chip.selected && formStyles.chipSelected]}
          onPress={chip.onPress}
        >
          <Text style={[formStyles.chipText, chip.selected && formStyles.chipTextSelected]}>
            {chip.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
