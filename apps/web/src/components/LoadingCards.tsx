import { Card, CardContent, Skeleton, Stack } from '@mui/material';

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <Stack spacing={2} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index}>
          <CardContent>
            <Skeleton variant="text" width="42%" height={28} />
            <Skeleton variant="text" width="68%" />
            <Skeleton variant="rounded" height={24} width={140} sx={{ mt: 1.5 }} />
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}
