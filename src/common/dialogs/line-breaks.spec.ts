import { brToNewline } from './line-breaks';

describe('提示文字里的换行标签', () => {
  it('<br> 换成换行，其它标签原样保留、不解析', () => {
    expect(brToNewline('取数失败:<br>编号不存在<BR/>请重试<br />')).toBe('取数失败:\n编号不存在\n请重试\n');
    expect(brToNewline('<b>粗</b><script>x</script>')).toBe('<b>粗</b><script>x</script>');
    expect(brToNewline(undefined)).toBeUndefined();
  });
});
