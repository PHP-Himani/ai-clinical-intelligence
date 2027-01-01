export function List({ items, label }: { items: string[], label?: string }) {
    if (!items.length) return null
    return <>
        {label && <h3>{label}</h3>}
        <ul>{items.map((value, index) => <li key={index}>{value}</li>)}</ul>
    </>
}
