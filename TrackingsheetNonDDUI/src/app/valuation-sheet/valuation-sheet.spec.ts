import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ValuationSheet } from './valuation-sheet';

describe('ValuationSheet', () => {
  let component: ValuationSheet;
  let fixture: ComponentFixture<ValuationSheet>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ValuationSheet],
    }).compileComponents();

    fixture = TestBed.createComponent(ValuationSheet);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
