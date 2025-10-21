'use client';

import { useEffect, useState, useRef } from 'react';
import { LineChart } from '@coinbase/cds-web-visualization';
import { Box } from '@coinbase/cds-web/layout';
import { TextTitle1, TextTitle3, TextBody, TextLabel1 } from '@coinbase/cds-web/typography';
import type { PriceChartData } from '../../types';

export function EthereumPriceChart() {
  const [chartData, setChartData] = useState<PriceChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrubbedIndex, setScrubbedIndex] = useState<number | null>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function fetchPriceData() {
      try {
        setLoading(true);
        const response = await fetch('/api/pricecharts');
        
        if (!response.ok) {
          throw new Error('Failed to fetch price chart data');
        }
        
        const data: PriceChartData = await response.json();
        setChartData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }

    fetchPriceData();
  }, []);

  if (loading) {
    return (
      <Box padding={10} display="flex" justifyContent="center" alignItems="center">
        <TextTitle3>Loading Ethereum price chart...</TextTitle3>
      </Box>
    );
  }

  if (error) {
    return (
      <Box padding={10} display="flex" justifyContent="center" alignItems="center">
        <TextTitle3 color="fgNegative">Error: {error}</TextTitle3>
      </Box>
    );
  }

  if (!chartData || chartData.prices.length === 0) {
    return (
      <Box padding={10} display="flex" justifyContent="center" alignItems="center">
        <TextTitle3>No data available</TextTitle3>
      </Box>
    );
  }

  // Extract timestamps, prices, market caps, and volumes from the data
  const timestamps = chartData.prices.map(([timestamp]) => timestamp);
  const prices = chartData.prices.map(([, price]) => price);
  const marketCaps = chartData.market_caps.map(([, marketCap]) => marketCap);
  const volumes = chartData.total_volumes.map(([, volume]) => volume);

  // Use scrubbed index if hovering, otherwise use the last data point
  const displayIndex = scrubbedIndex ?? prices.length - 1;
  const displayPrice = prices[displayIndex];
  const displayMarketCap = marketCaps[displayIndex];
  const displayVolume = volumes[displayIndex];
  const displayTimestamp = timestamps[displayIndex];

  // Format large numbers with B/M suffix
  const formatCurrency = (value: number | undefined) => {
    if (!value) return '$0';
    if (value >= 1e9) {
      return `$${(value / 1e9).toFixed(2)}B`;
    }
    if (value >= 1e6) {
      return `$${(value / 1e6).toFixed(2)}M`;
    }
    return `$${value.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  };

  // Format date as "Mon DD, YYYY"
  const formatDate = (timestamp: number | undefined) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  // Calculate X position based on the scrubbed index
  const calculateXPosition = () => {
    if (scrubbedIndex === null || !chartContainerRef.current) return null;
    
    const containerWidth = chartContainerRef.current.offsetWidth;
    const dataPoints = prices.length;
    
    // Calculate position as percentage of container width
    const percentage = scrubbedIndex / (dataPoints - 1);
    return percentage * containerWidth;
  };

  const scrubberX = calculateXPosition();

  return (
    <Box padding={10} display="flex" flexDirection="column" gap={4}>
      <Box position="relative" height={24}>
        <Box
          position="absolute"
          left={0}
          top={0}
          style={{
            transform: scrubberX !== null 
              ? `translateX(${Math.max(0, Math.min(scrubberX, (chartContainerRef.current?.offsetWidth || 0) - 100))}px)`
              : undefined,
            transition: 'transform 0.05s ease-out',
          }}
        >
          <TextBody color="fg" noWrap>
            ${displayPrice?.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} · {formatDate(displayTimestamp)}
          </TextBody>
        </Box>
      </Box>
      
      <Box height={400} width="100%" position="relative" ref={chartContainerRef}>
        {/* Vertical scrubber line */}
        {scrubbedIndex !== null && scrubberX !== null && (
          <Box
            position="absolute"
            left={0}
            top={0}
            bottom={0}
            width={1}
            background="fgMuted"
            style={{
              transform: `translateX(${scrubberX}px)`,
              transition: 'transform 0.05s ease-out',
              pointerEvents: 'none',
            }}
          />
        )}
        
        <LineChart
          series={[
            {
              id: 'eth-price',
              data: prices,
              color: '#0052FF',
              label: 'ETH Price (USD)',
            },
          ]}
          xAxis={{
            data: timestamps,
            scaleType: 'linear',
          }}
          height={400}
          strokeWidth={2}
          showArea={false}
          enableScrubbing
          renderPoints={(pointProps) => {
            // Only show point when scrubbing
            if (scrubbedIndex === null) return false;
            const isActivePoint = Math.round(pointProps.dataX) === scrubbedIndex;
            if (!isActivePoint) return false;
            
            // Return PointConfig object to render the point
            return {
              fill: '#0052FF',
              stroke: 'white',
              strokeWidth: 2,
              radius: 4,
            };
          }}
          onScrubberPositionChange={(position) => {
            if (typeof position === 'number') {
              setScrubbedIndex(Math.round(position));
            } else {
              setScrubbedIndex(null);
            }
          }}
        />
      </Box>

      <Box display="flex" gap={6} marginTop={-4}>
        <Box>
          <TextBody color="fgMuted" textTransform="uppercase" fontSize="caption">
            MARKET CAP
          </TextBody>
          <TextBody color="fg" fontWeight="title3" marginTop={-0.25}>
            {formatCurrency(displayMarketCap)}
          </TextBody>
        </Box>
        
        <Box>
          <TextBody color="fgMuted" textTransform="uppercase" fontSize="caption">
            24H VOLUME
          </TextBody>
          <TextBody color="fg" fontWeight="title3" marginTop={-0.25}>
            {formatCurrency(displayVolume)}
          </TextBody>
        </Box>
      </Box>
    </Box>
  );
}

