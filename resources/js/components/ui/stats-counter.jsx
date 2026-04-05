import { useEffect, useState } from 'react';


const StatsCounter = ({ initialValue = 0, plus = true, stopAt = Infinity, incrementInterval = 1000, countBy = 1 }) => {
  const [count, setCount] = useState(initialValue);

  useEffect(() => {
    const timer = setInterval(() => {
      if(plus) {
        setCount((prevCount) => prevCount !== stopAt ? prevCount + countBy : prevCount);
      } else {
        setCount((prevCount) => prevCount !== initialValue ? prevCount - countBy : prevCount);
      }
    }, incrementInterval);

    return () => clearInterval(timer);
  }, [ initialValue, incrementInterval, stopAt ]);

  return (
    <span>{count}</span>    
  )
}

export default StatsCounter
