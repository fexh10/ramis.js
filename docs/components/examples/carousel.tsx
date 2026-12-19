import { Presentation, Slide, Carousel, CarouselItem, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
        <Presentation presentationTheme={presentationThemes.midnight}>
          <Slide title="Carousel">
            <div style={{ height: '100%', padding: 80, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 32, lineHeight: 1.3 }}>
              <h2 style={{ fontSize: 88, fontWeight: 700 }}>Explore the gallery</h2>
              <Carousel variant="overlay" aria-label="Color gallery" style={{ width: '75%' }}>
                {['#164e63', '#365314', '#4c1d95'].map((color, index) => (
                  <CarouselItem key={color} caption={'Item ' + (index + 1)}>
                    <img
                      alt={'Color sample ' + (index + 1)}
                      src={'data:image/svg+xml,' + encodeURIComponent(
                        '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="' + color + '"/><text x="800" y="450" dominant-baseline="central" text-anchor="middle" fill="white" font-size="100" font-family="sans-serif">' + (index + 1) + '</text></svg>'
                      )}
                      style={{ width: '100%', height: 'auto', display: 'block' }}
                    />
                  </CarouselItem>
                ))}
              </Carousel>
            </div>
          </Slide>
        </Presentation>
      </div>
    </div>
  );
}
