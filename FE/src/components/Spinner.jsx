/** Reusable loading spinner — Tailwind CSS (Lecture 56) */
const Spinner = ({size = 'md'}) => {
  const sizes = {sm: 'h-5 w-5', md: 'h-8 w-8', lg: 'h-12 w-12'}
  return (
    <div className="flex justify-center items-center py-8">
      <div className={`${sizes[size]} animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600`} />
    </div>
  )
}
export default Spinner
