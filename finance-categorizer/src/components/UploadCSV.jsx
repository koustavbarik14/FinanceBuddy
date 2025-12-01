import Papa from 'papaparse'

export default function UploadCSV({ onData }) {
  return (
    <div className="p-4 border rounded-lg bg-white">
      <input
        type="file"
        accept=".csv"
        onChange={(e) => {
          const file = e.target.files[0]
          if (!file) return
          Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => onData(results.data.filter(Boolean)),
          })
        }}
      />
    </div>
  )
}
