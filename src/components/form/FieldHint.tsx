/** 欄位、開關下方固定的說明；id 給控制項的 aria-describedby */
export function FieldHint({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1 w-full text-xs leading-[1.4] text-mute">
      {children}
    </p>
  )
}
