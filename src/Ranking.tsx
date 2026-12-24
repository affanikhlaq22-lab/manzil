import { ranking, useHub } from './hub'

export function Ranking() {
  const list = ranking(useHub())
  let place = 0
  return (
    <ol className="ranking">
      {list.map((x) => (
        <li key={x.org}>
          <b className="place">{x.count ? ++place : '·'}</b>
          <span>{x.org}<small>{x.count ? x.count + (x.count === 1 ? ' review' : ' reviews') : 'No reviews yet'}</small></span>
          <strong>{x.count ? '★ ' + x.average.toFixed(1) : ''}</strong>
        </li>
      ))}
    </ol>
  )
}
