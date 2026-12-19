import { Carousel, CarouselItem } from 'ramisjs';

export default function Example() {
  return (
    <Carousel variant="overlay" autoplay={false} aria-label="Color gallery">
      {['#164e63', '#365314', '#4c1d95'].map((color, index) => (
        <CarouselItem key={color} caption={'Item ' + (index + 1)}>
          <div style={{ background: color, aspectRatio: '16 / 9', display: 'grid', placeItems: 'center', color: 'white', fontSize: 32 }}>
            {index + 1}
          </div>
        </CarouselItem>
      ))}
    </Carousel>
  );
}
