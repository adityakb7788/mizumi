const THEMES=[
  {id:'light',icon:'☀️',label:'Light'},
  {id:'dark',icon:'🌙',label:'Dark'},
  {id:'sakura',icon:'🌸',label:'Sakura'},
  {id:'sakura-dark',icon:'🌺',label:'Sakura dark'},
  {id:'snow',icon:'❄️',label:'Snow'},
  {id:'snow-dark',icon:'🌨️',label:'Snow dark'}
];
export default function ThemePicker({value,onChange}){
  return <div className="theme-picker">
    <div className="theme-picker-options" role="group" aria-label="Choose an appearance theme">
      {THEMES.map(({id,icon,label})=><button key={id} type="button" className={`theme-picker-option${value===id?' chosen':''}`} aria-label={`Use ${label} theme`} aria-pressed={value===id} title={`${label} theme`} onClick={()=>onChange(id)}>
        <span aria-hidden="true">{icon}</span><small>{label}</small>
      </button>)}
    </div>
  </div>;
}
