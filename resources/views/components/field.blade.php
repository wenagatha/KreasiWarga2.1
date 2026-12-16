@props(['name', 'label', 'type' => 'text', 'value' => null, 'hint' => null, 'required' => false, 'rows' => null, 'autocomplete' => null])
@php($id = 'f-'.str_replace(['[', ']', '.'], '-', $name))
<div {{ $attributes->only('class') }}>
  <label class="f" for="{{ $id }}">{{ $label }}@if ($required) <span aria-hidden="true" style="color:var(--orange-deep)">*</span>@endif</label>
  @if ($type === 'textarea')
    <textarea id="{{ $id }}" name="{{ $name }}" rows="{{ $rows ?? 3 }}" @class(['input', 'is-invalid' => $errors->has($name)]) @required($required) {{ $attributes->except('class') }}>{{ old($name, $value) }}</textarea>
  @elseif ($type === 'select')
    <select id="{{ $id }}" name="{{ $name }}" @class(['input', 'is-invalid' => $errors->has($name)]) @required($required) {{ $attributes->except('class') }}>{{ $slot }}</select>
  @else
    <input id="{{ $id }}" name="{{ $name }}" type="{{ $type }}" value="{{ $type === 'password' ? '' : old($name, $value) }}" @class(['input', 'is-invalid' => $errors->has($name)]) @required($required) @if ($autocomplete) autocomplete="{{ $autocomplete }}" @endif {{ $attributes->except('class') }}>
  @endif
  @error($name)<p class="field-err">{{ $message }}</p>@enderror
  @if ($hint && ! $errors->has($name))<p class="hint">{{ $hint }}</p>@endif
</div>
