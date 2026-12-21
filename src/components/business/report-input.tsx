import { useRef, useState } from 'react'
import { Icon } from '@/components/base/icon'
import s from '@/pages/platform.module.css'

export function ReportInput({ title, onImport }: { title: string; onImport: (data: unknown) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  return (
    <>
      <button className={s.secondary} onClick={() => input.current?.click()}>
        <Icon name="import" size={16} />
        {title}
      </button>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label={title}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > 1024 * 1024) throw Error('请选择小于 1 MB 的 JSON 摘要。')
            const text = await file.text()
            onImport(JSON.parse(text))
            setMessage('')
          } catch (error) {
            setMessage(
              error instanceof Error && !(error instanceof SyntaxError)
                ? error.message
                : '无法读取 JSON 文件。',
            )
          }
        }}
      />
      {message && (
        <p role="alert" className={s.error}>
          {message}
        </p>
      )}
    </>
  )
}
