import { useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Icon } from '@/components/base/icon'
import { PROJECTS } from '@/utils/quality'
import s from './workbench.module.css'

const routes = [
  ['/workspace', 'tasks', '任务执行', PROJECTS.backend[0]],
  ['/ask', 'ask', '文档问答', PROJECTS.agent[0]],
  ['/knowledge', 'graph', '知识推理', PROJECTS.graph[0]],
  ['/data', 'data', '语料治理', PROJECTS.quality[0]],
  ['/eval', 'chart', '评测中心', PROJECTS.evaluation[0]],
] as const

export function Workbench() {
  const { pathname } = useLocation()
  const current = routes.find(([path]) => path === pathname) ?? routes[0]
  const [open, setOpen] = useState(false)
  const guide = useRef<HTMLDialogElement>(null)
  return (
    <div
      className={s.root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      {open && <button className={s.shade} aria-label="收起导航" onClick={() => setOpen(false)} />}
      <aside className={s.rail} data-open={open}>
        <Link className={s.brand} to="/eval" onClick={() => setOpen(false)}>
          <img width="32" height="32" src="/favicon.svg" alt="" />
          RiskAgent
        </Link>
        <nav aria-label="项目导航">
          {routes.map(([to, icon, title, project], i) => (
            <div key={to}>
              {(i === 0 || i === 3) && <p className={s.group}>{i ? '数据与质量' : '业务应用'}</p>}
              <NavLink to={to} onClick={() => setOpen(false)} data-selected={current[0] === to}>
                <Icon name={icon} size={20} />
                <span>
                  {title}
                  <small>{project}</small>
                </span>
              </NavLink>
            </div>
          ))}
        </nav>
        <svg
          aria-hidden="true"
          className={s.waves}
          viewBox="0 0 220 132"
          fill="none"
          stroke="currentColor"
          strokeWidth=".75"
        >
          {Array.from({ length: 25 }, (_, i) => (
            <path
              key={i}
              d={`M-20 ${30 + i * 3}Q53 ${182 - i * 6} 120 ${70 + i * 2}T250 ${20 + i * 4}`}
            />
          ))}
        </svg>
        <button
          className={s.guide}
          onClick={() => {
            setOpen(false)
            guide.current?.showModal()
          }}
        >
          <Icon name="help" />
          使用说明
        </button>
      </aside>
      <div className={s.container}>
        <header className={s.bar}>
          <button aria-label="项目导航" aria-expanded={open} onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
          <span>风控工作台</span>
          <Icon name="arrow" size={13} />
          <strong>{current[3]}</strong>
          <span className={s.tag}>
            <Icon name="layers" size={16} />
            {current[0] === '/eval' || current[0] === '/data' ? '只读分析' : '服务接口'}
          </span>
        </header>
        <div className={s.page}>
          <Outlet />
        </div>
      </div>
      <dialog className={s.dialog} ref={guide}>
        <button aria-label="关闭说明" onClick={() => guide.current?.close()}>
          <Icon name="close" />
        </button>
        <h2>使用说明</h2>
        <p>
          从评测中心选一项指标，可查看两轮分子、分母和差距，再跳转到对应项目。语料治理展示第十二轮的知识加工结果，导入文件只在本页解析。
        </p>
        <p>
          文档问答和知识推理需要接通对应服务。切换项目时可以带入问题，点击提交才会发送，可能产生模型调用费用。服务密钥仅在当前页面内存中有效。
        </p>
        <p>任务执行连接业务后端，提交前请核实目标环境和写入权限。导航离开不会撤销后台任务。</p>
      </dialog>
    </div>
  )
}
