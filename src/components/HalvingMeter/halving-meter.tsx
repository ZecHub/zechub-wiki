'use client';
import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

// Same-origin proxy for on-chain data (Cipherscan; see pages/api/blockchain-data).
const api = ['/api/blockchain-data'];

function fetchData(url: any) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onload = function () {
      if (xhr.status === 200) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error(`Invalid JSON from ${url}`));
        }
      } else {
        reject(new Error(`API request error: ${xhr.status} ${xhr.statusText}`));
      }
    };
    xhr.onerror = function () {
      reject(new Error('Network error'));
    };
    xhr.send();
  });
}

type HalvingMeterProps = {
  chartRef?: RefObject<HTMLDivElement | null>;
};

export const HalvingMeter = ({ chartRef, ...props }: HalvingMeterProps) => {
  const [halvingDate, setHalvingDate] = useState(0);
  const [currentBlock, setCurrentBlock] = useState(0);
  const [blocksToHalving, setBlocksToHalving] = useState(0);
  const [countDownDate, setCountDownDate] = useState(0);
  const [days, setDays] = useState('00');
  const [hours, setHours] = useState('00');
  const [minutes, setMinutes] = useState('00');
  const [seconds, setSeconds] = useState('00');
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  // NU7 (block 3,543,405) cut the block spacing from 75 to 25 seconds, so a
  // halving period is now 5,040,000 blocks (ZIP 218) and the third halving moved
  // from block 4,406,400 to 3543405 + 3 * (4406400 - 3543405) (ZIP 214).
  const nextHalvingBlock = 6132390;
  const halvingInterval = 5040000; // PostNU7HalvingInterval
  const blockSpacingSecs = 25;     // PostNU7PoWTargetSpacing

  // Fetch data once on mount
  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const apiData = await Promise.all(api.map((url) => fetchData(url)));
        const z_stats: any = apiData[0];
        const blocks = z_stats?.data?.blocks;
        if (typeof blocks !== "number" || !Number.isFinite(blocks)) {
          throw new Error("Missing block height from blockchain-data");
        }
        const remaining = nextHalvingBlock - blocks;
        
        setCurrentBlock(blocks);
        setBlocksToHalving(remaining);
        
        const secsToHalving = remaining * blockSpacingSecs;
        const cntDownDate = new Date().getTime() + secsToHalving * 1000;
        
        setCountDownDate(cntDownDate);
        setHalvingDate(cntDownDate);
        setLoading(false);
      } catch (err) {
        console.log('An error occurred:', err);
        setUnavailable(true);
        setLoading(false);
      }
    };

    fetchAllData();
  }, []); // Empty dependency array - only run once

  // Progress through the current halving period, from the share still to go. This
  // period has blocks of both spacings, so a plain ratio of block counts since
  // the last halving would be too low.
  const progressPercent = currentBlock > 0 ?
    (1 - blocksToHalving / halvingInterval) * 100 : 0;

  // Separate effect for the countdown timer
  useEffect(() => {
    if (!countDownDate || countDownDate === 0) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const distance = countDownDate - now;

      if (distance < 0) {
        setDays('00');
        setHours('00');
        setMinutes('00');
        setSeconds('00');
        return;
      }

      const d = Math.floor(distance / (1000 * 60 * 60 * 24))
        .toString()
        .padStart(2, '0');
      setDays(d);

      const h = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
        .toString()
        .padStart(2, '0');
      setHours(h);

      const m = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60))
        .toString()
        .padStart(2, '0');
      setMinutes(m);

      const s = Math.floor((distance % (1000 * 60)) / 1000)
        .toString()
        .padStart(2, '0');
      setSeconds(s);
    };

    // Update immediately
    updateTimer();

    // Then update every second
    const intervalId = setInterval(updateTimer, 1000);

    return () => clearInterval(intervalId);
  }, [countDownDate]);

  if (loading) {
    return (
      <div className='flex flex-col my-8 space-y-4 border-2 border-blue-200 p-4'>
        <h2 className='font-bold'>Halving Meter</h2>
        <p>Loading...</p>
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className='flex flex-col my-8 space-y-4 border-2 border-blue-200 p-4'>
        <h2 className='font-bold'>Halving Meter</h2>
        <p>Halving data is currently unavailable.</p>
      </div>
    );
  }

  return (
    <div
      ref={chartRef}
      className='flex flex-col my-8 space-y-4 p-4'
      id='halving-meter'
    >
      <h2 className='font-bold'>Halving Meter</h2>
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-4'>
        <div className='shadow-lg p-4 rounded-md'>
          <h2 className='font-bold capitalize text-lg text-blue-500 py-2'>
            Current Block
          </h2>
          <div className='pt-2'>
            <div>
              <span>{currentBlock.toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>
        <div className='shadow-lg p-4 rounded-md'>
          <h2 className='font-bold capitalize text-lg text-blue-500 py-2'>
            Halving Date
          </h2>
          <div className='pt-2'>
            <div>
              <span>{new Date(halvingDate).toDateString()}</span>
            </div>
          </div>
        </div>
        <div className='shadow-lg p-4 rounded-md'>
          <h2 className='font-bold capitalize text-lg text-blue-500 py-2'>
            Blocks Until Halving
          </h2>
          <div className='pt-2'>
            <div>
              <span>{blocksToHalving.toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>
      </div>
      <div id='halving-bar' className='flex flex-col space-y-4'>
        <h1 className='font-bold mt-8'>Halving Progress (%)</h1>
        <div className='relative w-full h-12 bg-gray-200 rounded-lg overflow-hidden'>
          <div
            className='absolute top-0 left-0 h-full bg-blue-500 transition-all duration-300'
            style={{ width: `${Math.min(progressPercent, 100).toFixed(2)}%` }}
          ></div>
          <span className='absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 font-bold text-gray-800 z-10'>
            {Math.min(progressPercent, 100).toFixed(2) + '%'}
          </span>
        </div>
        <h2 className='flex justify-center text-xl font-bold'>
          {`${days}d ${hours}h ${minutes}m ${seconds}s to go!`}
        </h2>
      </div>
      
      {/* Highlighted Information Box */}
      <div className='bg-yellow-50 dark:bg-gray-800 border border-yellow-200 rounded-lg p-4 mt-4'>
        <p className='text-sm dark:text-white text-yellow-800 font-medium'>
          Zcash halvings stay in place
        </p>
        <p className='text-sm dark:text-white text-yellow-700 mt-2'>
          Network Upgrade 7 (NU7) kept the halving schedule. Under ZIP 237, ZEC held in the Network Sustainability Mechanism will be reissued on top of the normal block subsidy from block 8,939,664.
        </p>
        <div className='text-sm dark:text-white text-yellow-700 mt-2'>
          <p className='font-medium'>Learn More:</p>
          <a 
            href='https://zips.z.cash/zip-0237'
            target='_blank' 
            rel='noopener noreferrer'
            className='text-blue-600 hover:text-blue-800 underline'
          >
            https://zips.z.cash/zip-0237
          </a>
        </div>
      </div>
    </div>
  );
};