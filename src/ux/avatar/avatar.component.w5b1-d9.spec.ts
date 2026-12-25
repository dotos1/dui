/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 item T3_ts_dui-S19-02 (AvatarComponent error fallback and binding).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S19-02` 回归测试：AvatarComponent 图片加载失败回退、data URL 校验与防循环。
 */

import { ChangeDetectorRef, SimpleChange } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AvatarComponent } from './avatar.component';
import { AvatarService } from './avatar.service';
import { AvatarConfigService } from './avatar-config.service';
import { AVATAR_CONFIG } from './avatar-config.token';
import { IAVatar } from './avatar.interface';

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('AvatarComponent image fallback & data URL handling (T3_ts_dui-S19-02)', () => {
  let fixture: ComponentFixture<AvatarComponent>;
  let component: AvatarComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule],
      declarations: [AvatarComponent],
      providers: [
        AvatarService,
        AvatarConfigService,
        { provide: AVATAR_CONFIG, useValue: {} },
        { provide: HttpClient, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AvatarComponent);
    component = fixture.componentInstance;
  });

  function setValueInput(val: IAVatar | null | undefined): void {
    const prev = component.value;
    component.value = val;
    component.ngOnChanges({
      value: new SimpleChange(prev, component.value, false),
    });
    fixture.detectChanges();
  }

  it('renders a valid HTTP image avatar without mutating caller input object', () => {
    const rawInput: IAVatar = {
      id: 'u1',
      name: 'Alice Smith',
      avatar: 'https://example.test/alice.png',
      getAvatar: () => 'AS',
    };
    const detectSpy = spyOn(
      fixture.debugElement.injector.get(ChangeDetectorRef),
      'detectChanges'
    );

    component.value = rawInput;
    // Setter must not mutate caller object or call detectChanges synchronously
    expect(rawInput.src).toBeUndefined();
    expect(detectSpy).not.toHaveBeenCalled();

    component.ngOnChanges({ value: new SimpleChange(null, component.value, true) });
    fixture.detectChanges();

    expect(component.isImageAvatar).toBe(true);
    expect(component.avatarSrc).toBe('https://example.test/alice.png');
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('https://example.test/alice.png');
  });

  it('renders a valid data:image URL through [src] binding without clearing avatarSrc', () => {
    setValueInput({
      id: 'u2',
      name: 'Bob Jones',
      src: VALID_PNG_DATA_URL,
      getAvatar: () => 'BJ',
    });

    expect(component.isImageAvatar).toBe(true);
    expect(component.avatarSrc).not.toBe('');
    expect(component.avatarSrc).not.toBeNull();
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe(VALID_PNG_DATA_URL);
  });

  it('still shows a base64 image whose MIME type is missing or generic (IM vCard photos)', () => {
    for (const header of ['data:;base64', 'data:undefined;base64', 'data:application/octet-stream;base64']) {
      const src = header + VALID_PNG_DATA_URL.slice(VALID_PNG_DATA_URL.indexOf(','));
      setValueInput({ id: 'u2', name: 'Bob Jones', src, getAvatar: () => 'BJ' });
      expect(component.isImageAvatar).toBe(true);
      expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(src);
    }
  });

  it('falls back to initials text avatar once on HTTP image error without looping', () => {
    setValueInput({
      id: 'u3',
      name: 'Jane Doe',
      src: 'https://example.test/missing-404.png',
      getAvatar: () => 'JD',
    });

    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img');
    expect(img).not.toBeNull();

    // Simulate browser firing (error) on broken image
    img?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(component.isImageAvatar).toBe(false);
    expect(component.avatarSrc).toBeNull();
    expect(component.avatarText).toBe('JD');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('JD');

    // Repeated calls to fetchAvatarSource() must NOT flip back to broken image
    component.fetchAvatarSource();
    fixture.detectChanges();
    expect(component.isImageAvatar).toBe(false);
    expect(component.avatarSrc).toBeNull();
  });

  it('immediately falls back to text avatar for malformed/non-image data URLs and stops error loops on broken base64 images', () => {
    setValueInput({
      id: 'u4',
      name: 'Carl Max',
      src: 'data:image/png;base64,NOT_VALID_BASE64!!!',
      getAvatar: () => 'CM',
    });
    expect(component.isImageAvatar).toBe(false);
    expect(component.avatarText).toBe('CM');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();

    // Syntactically valid base64 that fails decoding in browser fires (error) once -> fallback to initials
    setValueInput({
      id: 'u5',
      name: 'Dana White',
      src: 'data:image/png;base64,AAAA',
      getAvatar: () => 'DW',
    });
    expect(component.isImageAvatar).toBe(true);
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img');
    expect(img).not.toBeNull();

    img?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(component.isImageAvatar).toBe(false);
    expect(component.avatarSrc).toBeNull();
    expect(component.avatarText).toBe('DW');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('handles empty string src and null value reset properly', () => {
    setValueInput({
      id: 'u6',
      name: 'Eva Green',
      src: '   ',
      getAvatar: () => 'EG',
    });
    expect(component.isImageAvatar).toBe(false);
    expect(component.avatarText).toBe('EG');

    setValueInput(null);
    expect(component.value).toBeNull();
    expect(component.avatarSrc).toBeNull();
    expect(component.avatarText).toBeNull();
    expect(component.isImageAvatar).toBe(false);
  });
});
